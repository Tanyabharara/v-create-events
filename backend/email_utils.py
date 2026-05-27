import logging

import httpx

from config import settings

logger = logging.getLogger(__name__)

RESEND_ENDPOINT = "https://api.resend.com/emails"


async def send_notification(subject: str, html_body: str, to: str | None = None) -> bool:
    """
    Send an email via Resend. If `to` is None, sends to the configured
    notify_email (i.e. you). Pass `to=customer_email` to confirm receipt to a lead.

    Failures are logged but never raised — a broken email integration must not
    cause the lead/newsletter API to return an error to the visitor.
    """
    if not settings.resend_api_key:
        logger.warning("RESEND_API_KEY not set, skipping email: %s", subject)
        return False

    payload = {
        "from": settings.from_email,
        "to": [to or settings.notify_email],
        "subject": subject,
        "html": html_body,
    }
    headers = {
        "Authorization": f"Bearer {settings.resend_api_key}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(RESEND_ENDPOINT, json=payload, headers=headers)
        if resp.status_code >= 300:
            logger.error("Resend send failed (%s): %s", resp.status_code, resp.text)
            return False
        return True
    except Exception as e:
        logger.exception("Resend send error: %s", e)
        return False
