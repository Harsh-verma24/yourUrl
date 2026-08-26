import { Worker } from "bullmq";
import { DEPLOYMENTS_QUEUE, connection, type DeploymentJob } from "@yoururl/queue";
import { db, markBuilding ,markFailed , markReady } from "@yoururl/db";

const worker = new Worker<DeploymentJob>(DEPLOYMENTS_QUEUE, 
    async(job)=>{
        const { deploymentId } = job.data;
        console.log(`[deploy] picked up ${deploymentId}`);

        const deployment = await db.query.deployments.findFirst({
            where :(d,{eq}) => eq(d.id , deploymentId),
            with: {project: true}
        })

        if(!deployment) throw new Error(`Deployment ${deploymentId} not found`);

        await markBuilding(deploymentId);
        console.log(`[deploy] building from ${deployment.project.repoUrl}....`);
         

        //TODO phase B: git clone + install + build

        await new Promise((r)=>setTimeout(r, 1500));

        const url = `https://${deployment.project.subdomain}.yoururl.com`
        await markReady(deploymentId, url);
        console.log(`[deploy] ready at ${url}`);
    },
    {connection}
);

worker.on("completed", (job) => {
    console.log(`[deploy] completed ${job.id}`);
});
worker.on("failed", (job, err) => {
    console.error(`[deploy] failed ${job?.id} with ${err.message}`);
    if(job?.data.deploymentId) markFailed(job.data.deploymentId, err.message);
})

console.log(`Deployment worker started, listening to ${DEPLOYMENTS_QUEUE} queue...`);