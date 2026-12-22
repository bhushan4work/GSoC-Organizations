export function parseContactMessage(fields) {
  const name = typeof fields?.name === 'string' ? fields.name.trim() : '';
  const email = typeof fields?.email === 'string' ? fields.email.trim() : '';
  const message =
    typeof fields?.message === 'string' ? fields.message.trim() : '';

  if (
    name.length > 100 ||
    email.length > 254 ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(
      email,
    ) ||
    message.length < 10 ||
    message.length > 4000
  ) {
    return null;
  }

  return { name, email, message };
}
