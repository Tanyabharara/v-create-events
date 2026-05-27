from datetime import datetime
from typing import Optional

from sqlmodel import Field, Session, SQLModel, create_engine, select

from config import settings

engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if settings.database_url.startswith("sqlite") else {},
)


class Lead(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    email: str
    phone: Optional[str] = None
    message: Optional[str] = None
    source: str = "unknown"  # "explore" | "themes" | "services" | etc.
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class NewsletterSignup(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class Theme(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    tagline: Optional[str] = None  # e.g. "Most Popular"
    description: str
    price_min: int  # INR rupees
    price_max: Optional[int] = None  # None = "starting at"
    image_url: Optional[str] = None
    is_featured: bool = False
    display_order: int = Field(default=0, index=True)
    is_active: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Vendor(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    category: str = Field(index=True)  # "dance" | "band" | "dj"
    tagline: Optional[str] = None  # e.g. "Bollywood", "Sufi Fusion"
    description: str
    rating: float = 0.0
    review_count: int = 0
    price_min: Optional[int] = None
    price_max: Optional[int] = None
    image_url: Optional[str] = None
    is_featured: bool = False
    display_order: int = Field(default=0, index=True)
    is_active: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    _seed_if_empty()


def _seed_if_empty() -> None:
    """Populate themes and vendors tables from the original HTML cards
    on first boot. Idempotent — does nothing if rows already exist."""
    from seed import SEED_THEMES, SEED_VENDORS

    with Session(engine) as s:
        if not s.exec(select(Theme)).first():
            s.add_all([Theme(**t) for t in SEED_THEMES])
        if not s.exec(select(Vendor)).first():
            s.add_all([Vendor(**v) for v in SEED_VENDORS])
        s.commit()


def get_session():
    with Session(engine) as session:
        yield session
