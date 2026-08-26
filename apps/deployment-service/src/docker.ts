import { spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join,posix } from "node:path";


export function runDocker(
    args: string[],
): Promise<{ code: number; output: string }> {
    return new Promise((resolve, reject) => {
        const child = spawn("docker", args);
        let output = "";
        child.stdout.on("data", (d) => (output += d.toString()));
        child.stderr.on("data", (d) => (output += d.toString()));
        child.on("error", reject);
        child.on("close", (code) => resolve({ code: code ?? -1, output }));
    });
}

const BUILDER_IMAGE = "node:22-slim";

export async function buildInContainers(
    workDir: string,
    project: {
        installCommand: string | null;
        buildCommand: string | null;
        rootDirectory: string;
        outputDirectory: string;
    },
) {
    const install = project.installCommand ?? "npm install";
    const build = project.buildCommand ?? "npm run build";
    const root = project.rootDirectory || ".";
    const outputDir = project.outputDirectory || "dist";
    const created = await runDocker([
        "create", "-w", "/app",
        BUILDER_IMAGE,
        "sh", "-c", `cd ${root} && ${install} && ${build}`
    ]);

    if (created.code !== 0) throw new Error(`docker create failed: ${created.output}`)

    const containerId = created.output.trim();
    try {
        const cp = await runDocker(["cp", `${workDir}/.`, `${containerId}:/app`])
        if (cp.code !== 0) throw new Error(`docker cp (in) failed: ${cp.output}`)

        const run = await runDocker(["start", "-a", containerId])
       if(run.code !== 0) {
         return { exitCode: run.code, logs: run.output, containerId }
       }

       const hostOut = await mkdtemp(join(tmpdir(), "yoururl-out-"))
       const containerOut = posix.join("/app", root ,outputDir)
       const cpOut = await runDocker(["cp",`${containerId}:${containerOut}/.`, hostOut])
       if(cpOut.code !== 0) throw new Error(`docker cp (out) failed: is outputDirectory correct ? ${cpOut.output}`)
          return { exitCode: run.code, logs: run.output, outputDir: hostOut }
    }finally{
        await runDocker(["rm","-f",containerId])
    }
}
