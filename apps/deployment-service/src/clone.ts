
import {simpleGit} from "simple-git";
import {  mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";




export async function cloneRepo(repoUrl : string , branch : string ){
    const dir = await mkdtemp(join(tmpdir(), "yoururl-build-"));

    const git = simpleGit();
    await git.clone(repoUrl , dir , ["--depth","1","--single-branch","--branch",branch]);

    const repo = simpleGit(dir);
    const commitSha = (await repo.revparse(["HEAD"])).trim();
    const log = await repo.log({ maxCount: 1 });
    const commitMessage = log.latest?.message || "";

    return {
        dir,
        commitSha,
        commitMessage
    };
  
}
