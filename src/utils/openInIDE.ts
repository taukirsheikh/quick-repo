import { Application, open, showToast, Toast } from "@raycast/api";
import { Project } from "../types";

export async function openInIDE(project: Project, app: Application): Promise<void> {
  const target = project.kind === "remote" && project.remoteUri ? project.remoteUri : project.path;
  try {
    await open(target, app);
  } catch (err) {
    await showToast({
      style: Toast.Style.Failure,
      title: `Failed to open in ${app.name}`,
      message: err instanceof Error ? err.message : String(err),
    });
  }
}
