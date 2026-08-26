import { Worker } from "bullmq";
import { cloneRepo } from "./clone";
import {
  DEPLOYMENTS_QUEUE,
  connection,
  type DeploymentJob,
} from "@yoururl/queue";
import { db, markBuilding, markFailed, markReady } from "@yoururl/db";
import { buildInContainers } from "./docker";
import { readdir } from "node:fs/promises";


const worker = new Worker<DeploymentJob>(
  DEPLOYMENTS_QUEUE,
  async (job) => {
    const { deploymentId } = job.data;
    console.log(`[deploy] picked up ${deploymentId}`);

    const deployment = await db.query.deployments.findFirst({
      where: (d, { eq }) => eq(d.id, deploymentId),
      with: { project: true },
    });

    if (!deployment) throw new Error(`Deployment ${deploymentId} not found`);

    await markBuilding(deploymentId);
    const {
      dir: workDir,
      commitSha,
      commitMessage,
    } = await cloneRepo(
      deployment.project.repoUrl,
      deployment.project.repoBranch,
    );
    console.log(
      `[deploy] cloned @ ${commitSha.slice(0, 7)} from ${deployment.project.repoUrl} (${commitMessage}) -> ${workDir}  `,
    );

  
    const { exitCode, logs , outputDir } = await buildInContainers(
      workDir,
      deployment.project,
    );
    if(exitCode !== 0 || !outputDir) {
      const tail = logs.length>4000 ? logs.slice(-4000) : logs
      await markFailed(deploymentId,tail);
      return;
    }
    console.log(`[build exit ${exitCode}]`);
    if (logs) console.log(logs);
    if (outputDir) console.log(`[build] artifact at ${outputDir}`,await readdir(outputDir))

    const url = `https://${deployment.project.subdomain}.yoururl.com`;
    await markReady(deploymentId, url);
    console.log(`[deploy] ready at ${url}`);
  },
  { connection },
);

worker.on("completed", (job) => {
  console.log(`[deploy] completed ${job.id}`);
});
worker.on("failed", async (job, err) => {
  console.error(`[deploy] failed ${job?.id} with ${err.message}`);
  if (job?.data.deploymentId) await markFailed(job.data.deploymentId, err.message);
});

console.log(
  `Deployment worker started, listening to ${DEPLOYMENTS_QUEUE} queue...`,
);
