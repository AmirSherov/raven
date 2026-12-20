// Round avatar: the uploaded picture, or the person's initial on a gold gradient.
export default function Avatar({ user, size = 36 }) {
  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  return user?.avatarUrl
    ? <img className="avatar" style={style} src={user.avatarUrl} alt="" />
    : <span className="avatar avatar-fallback" style={style} aria-hidden="true">{initial}</span>;
}
