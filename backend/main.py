import html
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlmodel import Session, select

from config import settings
from db import Lead, NewsletterSignup, Theme, Vendor, get_session, init_db
from email_utils import send_notification


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="V Create Events API", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)


# ---------- Admin auth ----------


def require_admin(authorization: Optional[str] = Header(default=None)) -> None:
    if not settings.admin_token:
        raise HTTPException(status_code=503, detail="Admin disabled — ADMIN_TOKEN not set on server")
    expected = f"Bearer {settings.admin_token}"
    if authorization != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing admin token")


# ---------- Schemas ----------


class LeadIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=40)
    message: Optional[str] = Field(default=None, max_length=2000)
    source: str = Field(default="unknown", max_length=40)


class NewsletterIn(BaseModel):
    email: EmailStr


class OkResponse(BaseModel):
    ok: bool = True


class ThemeIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    tagline: Optional[str] = Field(default=None, max_length=60)
    description: str = Field(min_length=1, max_length=1000)
    price_min: int = Field(ge=0)
    price_max: Optional[int] = Field(default=None, ge=0)
    image_url: Optional[str] = Field(default=None, max_length=2000)
    is_featured: bool = False
    display_order: int = 0


class VendorIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(pattern="^(dance|band|dj)$")
    tagline: Optional[str] = Field(default=None, max_length=60)
    description: str = Field(min_length=1, max_length=1000)
    rating: float = Field(default=0.0, ge=0.0, le=5.0)
    review_count: int = Field(default=0, ge=0)
    price_min: Optional[int] = Field(default=None, ge=0)
    price_max: Optional[int] = Field(default=None, ge=0)
    image_url: Optional[str] = Field(default=None, max_length=2000)
    is_featured: bool = False
    display_order: int = 0


# ---------- Health ----------


@app.get("/health")
def health():
    return {"ok": True, "service": "vcreateevents-api"}


# ---------- Leads (public POST, admin GET) ----------


@app.post("/leads", response_model=OkResponse)
async def create_lead(
    payload: LeadIn,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
):
    lead = Lead(
        name=payload.name.strip(),
        email=payload.email.lower(),
        phone=(payload.phone or "").strip() or None,
        message=(payload.message or "").strip() or None,
        source=payload.source.strip().lower() or "unknown",
    )
    session.add(lead)
    session.commit()
    session.refresh(lead)

    subject = f"[V Create Events] New consultation lead — {lead.source}"
    body = f"""
        <h2>New Consultation Lead</h2>
        <p><b>Name:</b> {html.escape(lead.name)}</p>
        <p><b>Email:</b> {html.escape(lead.email)}</p>
        <p><b>Phone:</b> {html.escape(lead.phone or "-")}</p>
        <p><b>Source:</b> {html.escape(lead.source)}</p>
        <p><b>Message:</b><br>{html.escape(lead.message or "-").replace(chr(10), "<br>")}</p>
        <hr>
        <p style="color:#888;font-size:12px">Lead id: {lead.id}</p>
    """
    background.add_task(send_notification, subject, body)

    return OkResponse()


@app.post("/newsletter", response_model=OkResponse)
async def newsletter_signup(
    payload: NewsletterIn,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
):
    email = payload.email.lower()
    existing = session.exec(select(NewsletterSignup).where(NewsletterSignup.email == email)).first()
    if existing:
        return OkResponse()

    signup = NewsletterSignup(email=email)
    session.add(signup)
    session.commit()

    background.add_task(
        send_notification,
        "[V Create Events] New newsletter signup",
        f"<p>New newsletter signup: <b>{html.escape(email)}</b></p>",
    )
    return OkResponse()


@app.get("/leads/count")
def leads_count(session: Session = Depends(get_session)):
    return {
        "leads": len(session.exec(select(Lead)).all()),
        "newsletter": len(session.exec(select(NewsletterSignup)).all()),
    }


# ---------- Public catalog (read-only) ----------


@app.get("/themes")
def list_themes(session: Session = Depends(get_session)):
    rows = session.exec(
        select(Theme).where(Theme.is_active == True).order_by(Theme.display_order, Theme.id)
    ).all()
    return rows


@app.get("/themes/{theme_id}")
def get_theme(theme_id: int, session: Session = Depends(get_session)):
    theme = session.get(Theme, theme_id)
    if not theme or not theme.is_active:
        raise HTTPException(404, "Theme not found")
    return theme


@app.get("/vendors")
def list_vendors(
    session: Session = Depends(get_session),
    category: Optional[str] = Query(default=None, pattern="^(dance|band|dj)$"),
):
    stmt = select(Vendor).where(Vendor.is_active == True)
    if category:
        stmt = stmt.where(Vendor.category == category)
    stmt = stmt.order_by(Vendor.display_order, Vendor.id)
    return session.exec(stmt).all()


@app.get("/vendors/{vendor_id}")
def get_vendor(vendor_id: int, session: Session = Depends(get_session)):
    vendor = session.get(Vendor, vendor_id)
    if not vendor or not vendor.is_active:
        raise HTTPException(404, "Vendor not found")
    return vendor


# ---------- Admin: themes ----------


@app.get("/admin/themes", dependencies=[Depends(require_admin)])
def admin_list_themes(session: Session = Depends(get_session)):
    return session.exec(select(Theme).order_by(Theme.display_order, Theme.id)).all()


@app.post("/admin/themes", dependencies=[Depends(require_admin)])
def admin_create_theme(payload: ThemeIn, session: Session = Depends(get_session)):
    theme = Theme(**payload.model_dump())
    session.add(theme)
    session.commit()
    session.refresh(theme)
    return theme


@app.put("/admin/themes/{theme_id}", dependencies=[Depends(require_admin)])
def admin_update_theme(theme_id: int, payload: ThemeIn, session: Session = Depends(get_session)):
    theme = session.get(Theme, theme_id)
    if not theme:
        raise HTTPException(404, "Theme not found")
    for k, v in payload.model_dump().items():
        setattr(theme, k, v)
    session.add(theme)
    session.commit()
    session.refresh(theme)
    return theme


@app.delete("/admin/themes/{theme_id}", dependencies=[Depends(require_admin)])
def admin_delete_theme(theme_id: int, session: Session = Depends(get_session)):
    """Soft delete — hides from public list but preserves the row."""
    theme = session.get(Theme, theme_id)
    if not theme:
        raise HTTPException(404, "Theme not found")
    theme.is_active = False
    session.add(theme)
    session.commit()
    return OkResponse()


# ---------- Admin: vendors ----------


@app.get("/admin/vendors", dependencies=[Depends(require_admin)])
def admin_list_vendors(session: Session = Depends(get_session)):
    return session.exec(select(Vendor).order_by(Vendor.category, Vendor.display_order, Vendor.id)).all()


@app.post("/admin/vendors", dependencies=[Depends(require_admin)])
def admin_create_vendor(payload: VendorIn, session: Session = Depends(get_session)):
    vendor = Vendor(**payload.model_dump())
    session.add(vendor)
    session.commit()
    session.refresh(vendor)
    return vendor


@app.put("/admin/vendors/{vendor_id}", dependencies=[Depends(require_admin)])
def admin_update_vendor(vendor_id: int, payload: VendorIn, session: Session = Depends(get_session)):
    vendor = session.get(Vendor, vendor_id)
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    for k, v in payload.model_dump().items():
        setattr(vendor, k, v)
    session.add(vendor)
    session.commit()
    session.refresh(vendor)
    return vendor


@app.delete("/admin/vendors/{vendor_id}", dependencies=[Depends(require_admin)])
def admin_delete_vendor(vendor_id: int, session: Session = Depends(get_session)):
    vendor = session.get(Vendor, vendor_id)
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    vendor.is_active = False
    session.add(vendor)
    session.commit()
    return OkResponse()


# ---------- Admin: leads & newsletter (read-only) ----------


@app.get("/admin/leads", dependencies=[Depends(require_admin)])
def admin_list_leads(session: Session = Depends(get_session)):
    return session.exec(select(Lead).order_by(Lead.created_at.desc())).all()


@app.get("/admin/newsletter", dependencies=[Depends(require_admin)])
def admin_list_newsletter(session: Session = Depends(get_session)):
    return session.exec(select(NewsletterSignup).order_by(NewsletterSignup.created_at.desc())).all()
