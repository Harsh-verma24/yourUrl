import {Queue} from "bullmq";
import {connection} from "./connection";

export const DEPLOYMENTS_QUEUE = "deployments";

export type DeploymentJob= {deploymentId : string}; 

export const deploymentsQueue = new Queue<DeploymentJob>(DEPLOYMENTS_QUEUE,{
    connection,
})

export async function enqueueDeployment( deploymentId : string){
    return deploymentsQueue.add(
        "deploy",
        {deploymentId},
        {
            attempts:1,
            removeOnComplete:100,
            removeOnFail:500,
        }
    )
}