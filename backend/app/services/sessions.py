import secrets


def new_session_id() -> str:
    return "s" + secrets.token_hex(7)
