const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const EC = require("elliptic").ec;
const ec = new EC("secp256k1");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(bodyParser.json());

let nonceStore = {};

app.get("/auth/nonce", (req, res) => {
    const { pubKey } = req.query;
    const nonce = Math.random().toString(36).substring(2);
    nonceStore[pubKey] = nonce;
    res.json({ nonce });
});

app.post("/auth/verify", (req, res) => {
    const { pubKey, signature } = req.body;
    const nonce = nonceStore[pubKey];

    if (!nonce) return res.json({ error: "Nonce missing" });

    const key = ec.keyFromPublic(pubKey, "hex");
    const ok = key.verify(nonce, signature);

    if (!ok) return res.json({ error: "Invalid Signature" });

    const token = jwt.sign({ sub: pubKey }, "SECRET", { expiresIn: "1h" });
    delete nonceStore[pubKey];

    res.json({ success: true, token });
});

app.listen(3000, () => console.log("API running on port 3000"));
