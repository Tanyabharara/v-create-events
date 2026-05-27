// Single source of truth for the backend URL.
// Change this once when you deploy (e.g. https://vcreateevents-api.onrender.com).
window.RV_API_BASE = "http://localhost:8000";

// Cloudinary config for admin image uploads (browser → Cloudinary direct).
// Sign up free at https://cloudinary.com → Dashboard → copy "Cloud name".
// Then go to Settings → Upload → "Add upload preset" → Signing Mode: Unsigned
// → save the preset name. Paste both below. Unsigned presets are SAFE to expose
// in client code — they only allow uploads, not deletions or account changes.
window.VCE_CLOUDINARY = {
  cloud_name: "YOUR_CLOUD_NAME",
  upload_preset: "YOUR_UPLOAD_PRESET",
  folder: "vcreateevents",  // optional — groups uploaded files in Cloudinary
};
