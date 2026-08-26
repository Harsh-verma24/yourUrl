import { eq } from "drizzle-orm";
import { db } from "./client";
import { deployments } from "./schema";

export async function markBuilding(id:string){
    await db.update(deployments)
    .set({status:"building", buildStartedAt: new Date()})
    .where(eq(deployments.id, id))
}

export async function markReady(id:string, deployedUrl:string){
    await db.update(deployments)
    .set({status:"ready", deployedUrl, buildEndedAt: new Date()})
    .where(eq(deployments.id, id))
}

export async function markFailed(id:string, message:string){
    await db.update(deployments)
    .set({status:"error",errorMessage: message, buildEndedAt: new Date()})
    .where(eq(deployments.id, id))
}