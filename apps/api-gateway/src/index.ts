import express from 'express';
import { toNodeHandler , fromNodeHeaders} from "better-auth/node";
import {auth} from "@yoururl/auth";

const app = express();

app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/me",async(req, res) => {
    const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
    })

    if(!session){
        return res.status(401).json({error: "Unauthorized"})
    }

    res.json({user: session.user})
})

const PORT = 4002;
app.listen(PORT, () => {
  console.log(`API Gateway is running on port ${PORT}`);
});