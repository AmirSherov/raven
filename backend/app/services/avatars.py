"""Avatar upload: validate, crop to a square, resize, store as WebP."""
import io
import secrets

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from ..config import get_settings

MAX_BYTES = 5 * 1024 * 1024
SIZE = 320
Image.MAX_IMAGE_PIXELS = 40_000_000


async def save_avatar(user_id: int, upload: UploadFile) -> str:
    raw = await upload.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "Image is too large (max 5 MB)")
    try:
        img = Image.open(io.BytesIO(raw))
        img.verify()
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img)
        img = ImageOps.fit(img.convert("RGBA" if "A" in img.getbands() else "RGB"), (SIZE, SIZE), Image.LANCZOS)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError, ValueError):
        raise HTTPException(400, "That file is not a valid image")
    d = get_settings().avatars_dir
    d.mkdir(parents=True, exist_ok=True)
    name = f"{user_id}-{secrets.token_hex(6)}.webp"
    img.save(d / name, "WEBP", quality=86, method=4)
    return name


def delete_avatar_file(name: str | None) -> None:
    if not name or "/" in name or "\\" in name or ".." in name:
        return
    try:
        (get_settings().avatars_dir / name).unlink(missing_ok=True)
    except OSError:
        pass
