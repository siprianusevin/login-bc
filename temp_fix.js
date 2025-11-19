// Tambahkan function validasi ini di auth.js
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function isValidPassword(password) {
  return password && password.length >= 6;
}

function isValidUsername(username) {
  return username && username.length >= 3;
}
