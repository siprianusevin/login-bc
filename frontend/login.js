document.getElementById("login").onclick = async () => {
  if (!keyPair) return alert("Generate wallet first!");

  const pub = keyPair.getPublic("hex");

  // Get Nonce
  const n = await fetch(`http://localhost:3000/auth/nonce?pubKey=${pub}`);
  const nonceData = await n.json();

  const signature = keyPair.sign(nonceData.nonce).toDER("hex");

  // Send signature to backend
  const verify = await fetch("http://localhost:3000/auth/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pubKey: pub, signature })
  });

  const data = await verify.json();
  document.getElementById("loginInfo").innerText = JSON.stringify(data, null, 2);
};
