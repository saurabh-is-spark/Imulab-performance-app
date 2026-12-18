const USER_FIELDS = [
  "id",
  "name",
  "email",
  "role",
  "linkedPartnerId",
  "inviteCode",
  "avatarUrl",
  "partnerKind",
];

export function toUserDto(user) {
  if (!user) return null;
  const safe = {};
  for (const field of USER_FIELDS) {
    if (typeof user[field] === "string") safe[field] = user[field];
  }
  if (user.avatarUrl === null) safe.avatarUrl = null;
  return safe;
}
