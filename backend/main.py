import html
from contextlib import asynccontextmanager
from datetime import date, datetime
from typing import Optional

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlmodel import Session, select

from auth import create_token, hash_password, require_user, verify_password
from config import settings
from db import Booking, Lead, Message, NewsletterSignup, Theme, User, Vendor, Wedding, get_session, init_db
from email_utils import send_notification


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="V Create Events API", version="0.3.0", lifespan=lifespan)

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
    # Honeypot — real users never fill this (it's hidden via CSS).
    # Bots auto-fill every input. Backend silently drops requests where this is set.
    company: Optional[str] = Field(default=None, max_length=200)


class NewsletterIn(BaseModel):
    email: EmailStr
    company: Optional[str] = Field(default=None, max_length=200)  # honeypot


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
    # Honeypot: bots fill every input. Real visitors can't see this field.
    # Return success so the bot thinks it worked — don't tip them off.
    if payload.company:
        return OkResponse()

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

    # 1) Notify admin (you/Vineet)
    admin_subject = f"[V Create Events] New consultation lead — {lead.source}"
    admin_body = f"""
        <h2>New Consultation Lead</h2>
        <p><b>Name:</b> {html.escape(lead.name)}</p>
        <p><b>Email:</b> {html.escape(lead.email)}</p>
        <p><b>Phone:</b> {html.escape(lead.phone or "-")}</p>
        <p><b>Source:</b> {html.escape(lead.source)}</p>
        <p><b>Message:</b><br>{html.escape(lead.message or "-").replace(chr(10), "<br>")}</p>
        <hr>
        <p style="color:#888;font-size:12px">Lead id: {lead.id}</p>
    """
    background.add_task(send_notification, admin_subject, admin_body)

    # 2) Confirm receipt to the customer
    customer_body = f"""
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; max-width: 560px; margin: 0 auto; color: #1b1c17;">
          <h2 style="color:#b80049;font-family:'Playfair Display',serif;">Thank you, {html.escape(lead.name.split()[0])}!</h2>
          <p>We received your consultation request and one of our planners will be in touch within 24 hours.</p>
          <p>In the meantime, feel free to reach out directly on WhatsApp or by phone:</p>
          <ul>
            <li><b>Vansh Bharara</b> — <a href="tel:+919871078782">+91 98710 78782</a></li>
            <li><b>Vineet Bharara</b> — <a href="tel:+919654157575">+91 96541 57575</a></li>
          </ul>
          <p style="margin-top:24px;">Warm regards,<br><b>V Create Events</b></p>
          <hr style="border:none;border-top:1px solid #e4bdc2;margin:24px 0;">
          <p style="font-size:12px;color:#888;">You're receiving this because you submitted a consultation request at V Create Events. If this wasn't you, please ignore.</p>
        </div>
    """
    background.add_task(
        send_notification,
        "Thanks for reaching out — V Create Events",
        customer_body,
        lead.email,
    )

    return OkResponse()


@app.post("/newsletter", response_model=OkResponse)
async def newsletter_signup(
    payload: NewsletterIn,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
):
    if payload.company:  # honeypot
        return OkResponse()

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
    # Welcome email to subscriber
    welcome_body = f"""
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; max-width: 560px; margin: 0 auto; color: #1b1c17;">
          <h2 style="color:#b80049;font-family:'Playfair Display',serif;">Welcome to V Create Events</h2>
          <p>You're on the list. Expect curated stories on royal Jai Mala themes, featured artists, and behind-the-scenes glimpses from our most recent weddings.</p>
          <p>Ready to plan something? WhatsApp Vansh: <a href="https://wa.me/919871078782">+91 98710 78782</a></p>
          <p style="margin-top:24px;">— V Create Events</p>
        </div>
    """
    background.add_task(send_notification, "Welcome to V Create Events", welcome_body, email)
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


# ============================================================
# Phase 3 — Auth, Couple dashboard, Admin user management
# ============================================================


# ---------- Auth schemas ----------


class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    name: str = Field(min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=40)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class TokenResponse(BaseModel):
    token: str
    user: dict


class WeddingIn(BaseModel):
    partner_name: Optional[str] = Field(default=None, max_length=120)
    wedding_date: Optional[date] = None
    total_budget_inr: int = Field(default=0, ge=0)
    active_theme_id: Optional[int] = None
    lead_planner_name: str = Field(default="Vansh Bharara", max_length=120)
    notes: Optional[str] = Field(default=None, max_length=2000)


class BookingIn(BaseModel):
    booking_type: str = Field(pattern="^(theme|vendor)$")
    theme_id: Optional[int] = None
    vendor_id: Optional[int] = None
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=500)
    status: str = Field(default="pending", pattern="^(pending|confirmed|cancelled)$")
    price_inr: int = Field(default=0, ge=0)
    scheduled_at: Optional[datetime] = None


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


# ---------- Helpers ----------


def user_summary(u: User) -> dict:
    return {"id": u.id, "email": u.email, "name": u.name, "phone": u.phone, "role": u.role}


def _get_or_404_wedding(session: Session, user: User) -> Wedding:
    w = session.exec(select(Wedding).where(Wedding.user_id == user.id)).first()
    if not w:
        raise HTTPException(404, "No wedding profile yet — your planner will set this up.")
    return w


# ---------- Public auth ----------


@app.post("/auth/signup", response_model=TokenResponse)
def signup(payload: SignupIn, session: Session = Depends(get_session)):
    existing = session.exec(select(User).where(User.email == payload.email.lower())).first()
    if existing:
        raise HTTPException(409, "An account with that email already exists. Try logging in.")
    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
        phone=(payload.phone or "").strip() or None,
        role="couple",
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return TokenResponse(token=create_token(user.id), user=user_summary(user))


@app.post("/auth/login", response_model=TokenResponse)
def login(payload: LoginIn, session: Session = Depends(get_session)):
    user = session.exec(select(User).where(User.email == payload.email.lower())).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Wrong email or password.")
    return TokenResponse(token=create_token(user.id), user=user_summary(user))


@app.get("/me")
def me(user: User = Depends(require_user)):
    return user_summary(user)


# ---------- Couple-facing endpoints ----------


@app.get("/me/wedding")
def my_wedding(user: User = Depends(require_user), session: Session = Depends(get_session)):
    w = _get_or_404_wedding(session, user)
    active_theme = session.get(Theme, w.active_theme_id) if w.active_theme_id else None
    return {
        "id": w.id,
        "partner_name": w.partner_name,
        "wedding_date": w.wedding_date.isoformat() if w.wedding_date else None,
        "total_budget_inr": w.total_budget_inr,
        "active_theme": active_theme.model_dump() if active_theme else None,
        "lead_planner_name": w.lead_planner_name,
        "notes": w.notes,
    }


@app.get("/me/wedding/bookings")
def my_bookings(user: User = Depends(require_user), session: Session = Depends(get_session)):
    w = _get_or_404_wedding(session, user)
    rows = session.exec(
        select(Booking).where(Booking.wedding_id == w.id).order_by(Booking.scheduled_at, Booking.id)
    ).all()
    total_spent = sum(b.price_inr for b in rows if b.status == "confirmed")
    return {"bookings": rows, "total_spent_inr": total_spent}


@app.get("/me/wedding/messages")
def my_messages(user: User = Depends(require_user), session: Session = Depends(get_session)):
    w = _get_or_404_wedding(session, user)
    return session.exec(
        select(Message).where(Message.wedding_id == w.id).order_by(Message.created_at)
    ).all()


@app.post("/me/wedding/messages")
def send_my_message(
    payload: MessageIn,
    background: BackgroundTasks,
    user: User = Depends(require_user),
    session: Session = Depends(get_session),
):
    w = _get_or_404_wedding(session, user)
    msg = Message(wedding_id=w.id, sender_role="couple", body=payload.body.strip())
    session.add(msg)
    session.commit()
    session.refresh(msg)
    background.add_task(
        send_notification,
        f"[V Create Events] New message from {user.name}",
        f"<p><b>{html.escape(user.name)}</b> ({html.escape(user.email)}) sent:</p>"
        f"<blockquote>{html.escape(msg.body).replace(chr(10), '<br>')}</blockquote>"
        f"<p style='color:#888;font-size:12px'>Reply via the admin Couples tab.</p>",
    )
    return msg


# ---------- Admin: users / weddings / bookings / messages ----------


@app.get("/admin/users", dependencies=[Depends(require_admin)])
def admin_list_users(session: Session = Depends(get_session)):
    users = session.exec(select(User).order_by(User.created_at.desc())).all()
    weddings = {w.user_id: w for w in session.exec(select(Wedding)).all()}
    return [
        {
            **user_summary(u),
            "created_at": u.created_at.isoformat(),
            "wedding_id": weddings[u.id].id if u.id in weddings else None,
            "wedding_date": weddings[u.id].wedding_date.isoformat() if u.id in weddings and weddings[u.id].wedding_date else None,
        }
        for u in users
    ]


class AdminUserIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    name: str = Field(min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=40)


@app.post("/admin/users", dependencies=[Depends(require_admin)])
def admin_create_user(payload: AdminUserIn, session: Session = Depends(get_session)):
    existing = session.exec(select(User).where(User.email == payload.email.lower())).first()
    if existing:
        raise HTTPException(409, "Email already in use.")
    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
        phone=(payload.phone or "").strip() or None,
        role="couple",
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user_summary(user)


@app.get("/admin/users/{user_id}/wedding", dependencies=[Depends(require_admin)])
def admin_get_wedding(user_id: int, session: Session = Depends(get_session)):
    w = session.exec(select(Wedding).where(Wedding.user_id == user_id)).first()
    return w  # may be None — frontend treats null as "not set up yet"


@app.put("/admin/users/{user_id}/wedding", dependencies=[Depends(require_admin)])
def admin_upsert_wedding(user_id: int, payload: WeddingIn, session: Session = Depends(get_session)):
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    w = session.exec(select(Wedding).where(Wedding.user_id == user_id)).first()
    if not w:
        w = Wedding(user_id=user_id, **payload.model_dump())
    else:
        for k, v in payload.model_dump().items():
            setattr(w, k, v)
    session.add(w)
    session.commit()
    session.refresh(w)
    return w


@app.get("/admin/users/{user_id}/bookings", dependencies=[Depends(require_admin)])
def admin_list_user_bookings(user_id: int, session: Session = Depends(get_session)):
    w = session.exec(select(Wedding).where(Wedding.user_id == user_id)).first()
    if not w:
        return []
    return session.exec(
        select(Booking).where(Booking.wedding_id == w.id).order_by(Booking.scheduled_at, Booking.id)
    ).all()


@app.post("/admin/users/{user_id}/bookings", dependencies=[Depends(require_admin)])
def admin_create_booking(user_id: int, payload: BookingIn, session: Session = Depends(get_session)):
    w = session.exec(select(Wedding).where(Wedding.user_id == user_id)).first()
    if not w:
        raise HTTPException(404, "Wedding profile not set up yet — create that first.")
    booking = Booking(wedding_id=w.id, **payload.model_dump())
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return booking


@app.put("/admin/bookings/{booking_id}", dependencies=[Depends(require_admin)])
def admin_update_booking(booking_id: int, payload: BookingIn, session: Session = Depends(get_session)):
    booking = session.get(Booking, booking_id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    for k, v in payload.model_dump().items():
        setattr(booking, k, v)
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return booking


@app.delete("/admin/bookings/{booking_id}", dependencies=[Depends(require_admin)])
def admin_delete_booking(booking_id: int, session: Session = Depends(get_session)):
    booking = session.get(Booking, booking_id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    session.delete(booking)
    session.commit()
    return OkResponse()


@app.get("/admin/users/{user_id}/messages", dependencies=[Depends(require_admin)])
def admin_list_user_messages(user_id: int, session: Session = Depends(get_session)):
    w = session.exec(select(Wedding).where(Wedding.user_id == user_id)).first()
    if not w:
        return []
    return session.exec(
        select(Message).where(Message.wedding_id == w.id).order_by(Message.created_at)
    ).all()


@app.post("/admin/users/{user_id}/messages", dependencies=[Depends(require_admin)])
def admin_reply(user_id: int, payload: MessageIn, session: Session = Depends(get_session)):
    w = session.exec(select(Wedding).where(Wedding.user_id == user_id)).first()
    if not w:
        raise HTTPException(404, "Wedding profile not set up yet.")
    msg = Message(wedding_id=w.id, sender_role="planner", body=payload.body.strip())
    session.add(msg)
    session.commit()
    session.refresh(msg)
    return msg
