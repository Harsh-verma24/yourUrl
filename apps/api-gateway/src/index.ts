import express from 'express';
import { toNodeHandler , fromNodeHeaders} from "better-auth/node";
import {auth} from "@yoururl/auth";
import {db,projects,deployments} from "@yoururl/db";
import {enqueueDeployment} from "@yoururl/queue";
import {Request, Response} from "express";

async function getUser(req: Request){
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  })
  return session?.user ?? null;
}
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

app.post("/api/projects", async (req, res) => {
  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });  

  const {name ,repoUrl , subdomain} = req.body ?? {};
  if(!name || !repoUrl || !subdomain){
    return res.status(400).json({error: "Missing required fields"})
  }

  try{
    const [project] = await db
    .insert(projects)
    .values({userId : user.id,name,repoUrl,subdomain})
    .returning();
    res.status(201).json({project})
  }catch(err:any){
    if(err.code === "23505"){
      return res.status(409).json({error:"subdomain already taken"})
  }console.error(err)
  res.status(500).json({error: "failed to create project"})
  }
})

app.post("/api/projects/:id/deployments", async (req, res) => {
const user = await getUser(req);
if (!user) return res.status(401).json({ error: "Unauthorized" });

const projectId = req.params.id;

const project = await db.query.projects.findFirst({
  where: (p,{eq})=>eq(p.id, projectId),
})
if(!project || project.userId !== user.id) {
  return res.status(404).json({error: "Project not found"})
}

const [deployment] = await db.insert(deployments).values({projectId}).returning();

await enqueueDeployment(deployment.id);

res.status(202).json({deployment})

})

app.get("/api/projects", async (req, res) => {
  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  const rows = await db.query.projects.findMany({
    where: (p,{eq})=>eq(p.userId, user.id),
  })
  res.json({projects: rows})
});

const PORT = 4002;
app.listen(PORT, () => {
  console.log(`API Gateway is running on port ${PORT}`);
});