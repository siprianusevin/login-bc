let privateKey = null;
let publicKey = null;
let address = null;

/* --------------------
   REGISTER FUNCTIONS
---------------------- */

function generateKeypair() {
  privateKey = [...crypto.getRandomValues(new Uint8Array(32))]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");

  publicKey = [...crypto.getRandomValues(new Uint8Array(32))]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");

  address = publicKey.slice(0, 20);

  const box = document.getElementById("reg-output");
  box.style.display = "block";
  box.innerText = 
`Private Key: ${privateKey}
Public Key: ${publicKey}
Address: ${address}`;
}

function finishRegister() {
  const nama = document.getElementById("nama").value;
  const nim = document.getElementById("nim").value;
  const jurusan = document.getElementById("jurusan").value;
  const email = document.getElementById("email").value;
  const pass = document.getElementById("password").value;
  const conf = document.getElementById("confPassword").value;

  if (!privateKey) return alert("Generate keypair dulu!");
  if (pass !== conf) return alert("Password tidak sama!");

  const user = {
    nama,
    nim,
    jurusan,
    email,
    privateKey,
    publicKey,
    address
  };

  localStorage.setItem("blockchainUser", JSON.stringify(user));

  alert("Registrasi berhasil!");
  window.location.href = "/frontend/index.html";
}

/* --------------------
   LOGIN FUNCTION
---------------------- */

function startLogin() {
  const email = document.getElementById("loginEmail").value;
  const addr = document.getElementById("loginAddress").value;

  const saved = JSON.parse(localStorage.getItem("blockchainUser"));

  if (!saved) {
    alert("Akun tidak ditemukan!");
    return;
  }

  if (saved.email !== email || saved.address !== addr) {
    alert("Email atau Address tidak sesuai!");
    return;
  }

  // login berhasil → ke dashboard
  window.location.href = "/frontend/dashboard.html";
}
