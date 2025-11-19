const EC = elliptic.ec;
const ec = new EC("secp256k1");

let keyPair = null;

document.getElementById("createWallet").onclick = () => {
    keyPair = ec.genKeyPair();
    const pub = keyPair.getPublic("hex");
    const priv = keyPair.getPrivate("hex");

    document.getElementById("walletInfo").innerText = `
    Public Key:
    ${pub}

    Private Key:
    ${priv}
    `;
};
