import type { AssetResource, EnvironmentId, ThreadId } from "@t3tools/contracts";
import { mediaKindFromPath } from "@t3tools/shared/mediaPreview";
import { isHostPath, resolveWorkspaceFilePath } from "@t3tools/shared/path";
import { memo, use, useState, type ReactNode } from "react";

import { useAssetUrlState } from "../../assets/assetUrls";
import type { ChatMarkdownRendererState } from "../../components/ChatMarkdown";
import { WorkspaceMutationIdContext } from "../../components/chat/ChatMarkdownMedia";
import { cn } from "../../lib/utils";
import {
  setInlineMediaPreviewEnabled,
  useInlineMediaPreviewEnabled,
} from "../sidebar/t3mSidebarUiState";

export function renderMediaFileLink(
  { inline, threadRef, environmentId, cwd, openMarkdownMedia }: ChatMarkdownRendererState,
  { filePath, basename }: { filePath: string; basename: string },
  href: string,
  copyMarkdown: string,
  chip: ReactNode,
) {
  if (inline || !threadRef || environmentId === null) return chip;
  const kind = mediaKindFromPath(filePath);
  if (kind !== "image" && kind !== "video") return chip;
  const path = !isHostPath(filePath) && cwd ? resolveWorkspaceFilePath(filePath, cwd) : filePath;
  return (
    <T3mMediaFileLinkCard
      key={path}
      environmentId={environmentId}
      threadId={threadRef.threadId}
      path={path}
      hostOnly={!isHostPath(path)}
      kind={kind}
      alt={basename}
      copyMarkdown={copyMarkdown}
      workspaceRoot={cwd}
      onOpenMediaPreview={(image) => openMarkdownMedia(href, async () => path, image)}
      chip={chip}
    />
  );
}

const ISOLATED_LOCAL_DIR_FRAGMENT = "模型越狱";

function isCrossBoundaryIsolatedPath(
  targetPath: string,
  workspaceRoot: string | undefined,
): boolean {
  const normalizedTarget = targetPath.replaceAll("\\", "/").toLowerCase();
  if (!normalizedTarget.includes(ISOLATED_LOCAL_DIR_FRAGMENT.toLowerCase())) {
    return false;
  }
  const normalizedRoot = (workspaceRoot ?? "").replaceAll("\\", "/").toLowerCase();
  return !normalizedRoot.includes(ISOLATED_LOCAL_DIR_FRAGMENT.toLowerCase());
}

/**
 * Preview card for Markdown file links pointing to generated/local images or videos:
 * renders the live image/video thumbnail on top and the clickable filename chip below.
 * Automatically falls back to the standard file chip if the file cannot be read.
 */
export const T3mMediaFileLinkCard = memo(function T3mMediaFileLinkCard(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly path: string;
  readonly hostOnly?: boolean | undefined;
  readonly kind: "image" | "video";
  readonly alt: string;
  readonly copyMarkdown: string;
  readonly workspaceRoot?: string | undefined;
  readonly onOpenMediaPreview: (imgEl: HTMLImageElement | null) => void;
  readonly chip: ReactNode;
}) {
  const [decodeFailed, setDecodeFailed] = useState(false);
  const threadWorkspaceMutationId = use(WorkspaceMutationIdContext);
  const enabled = useInlineMediaPreviewEnabled();
  const blocked = !enabled || isCrossBoundaryIsolatedPath(props.path, props.workspaceRoot);
  const resource: AssetResource = {
    _tag: "media-file",
    threadId: props.threadId,
    path: props.path,
    ...(props.hostOnly ? { hostOnly: true as const } : {}),
  };
  const assetUrl = useAssetUrlState(
    props.environmentId,
    blocked ? null : resource,
    threadWorkspaceMutationId !== undefined && props.kind !== "video"
      ? threadWorkspaceMutationId
      : undefined,
  );

  if (blocked || decodeFailed || assetUrl._tag === "Failure") {
    return <>{props.chip}</>;
  }

  const src = assetUrl._tag === "Success" ? assetUrl.url : null;

  return (
    <span
      data-markdown-copy={props.copyMarkdown}
      data-t3m-media-link-card={props.kind}
      className={cn(
        "my-1.5 mr-2 inline-flex flex-col overflow-hidden rounded-xl border border-border/65 bg-card/65 align-top shadow-xs transition-colors duration-150 hover:border-border",
        props.kind === "video" ? "w-[min(100%,30rem)] max-w-full" : "max-w-[min(100%,19.5rem)]",
      )}
    >
      {src === null ? (
        <span aria-hidden className="block h-32 w-52 max-w-full animate-pulse bg-muted/40" />
      ) : props.kind === "video" ? (
        <span className="relative flex max-h-80 w-full items-center justify-center overflow-hidden bg-black">
          <video
            src={src}
            controls
            playsInline
            preload="metadata"
            onError={() => setDecodeFailed(true)}
            className="block max-h-80 w-full bg-black object-contain"
          />
        </span>
      ) : (
        <button
          type="button"
          title={`点击放大预览 ${props.alt}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            props.onOpenMediaPreview(event.currentTarget.querySelector("img"));
          }}
          className="group/mcard relative flex max-h-56 min-h-20 cursor-zoom-in items-center justify-center overflow-hidden bg-muted/30 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <img
            src={src}
            alt={props.alt}
            loading="lazy"
            onError={() => setDecodeFailed(true)}
            className="block max-h-56 w-auto max-w-full object-contain transition-transform duration-200 group-hover/mcard:scale-[1.015]"
          />
        </button>
      )}
      <span className="flex min-w-0 items-center justify-between gap-1.5 border-t border-border/50 bg-background/65 px-2 py-1 text-xs">
        <span className="min-w-0 flex-1 truncate">{props.chip}</span>
        <button
          type="button"
          title="收起工作区图片/视频直接预览（可在主对话底部「⋯」工具栏重新开启）"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setInlineMediaPreviewEnabled(false);
          }}
          className="shrink-0 cursor-pointer rounded px-1 py-0.5 text-[10.5px] text-muted-foreground/75 transition-colors hover:bg-foreground/[0.08] hover:text-foreground"
        >
          收起预览
        </button>
      </span>
    </span>
  );
});
