import { useEffect, useRef, useState } from "react";
import styled, { useTheme } from "styled-components";

import { webLink } from "utils/link";

// Preview of an entry's public post. X posts are embedded with X's official
// widget; any other link gets a plain card. The program keeps no copy of the
// content, so when a post is deleted or made private the preview says so.

declare global {
  interface Window {
    twttr?: {
      widgets: {
        createTweet: (
          id: string,
          target: HTMLElement,
          options?: { theme?: "light" | "dark"; dnt?: boolean; conversation?: "none" | "all" }
        ) => Promise<HTMLElement | undefined>;
      };
    };
  }
}

const X_STATUS = /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/i;
const X_WIDGETS_URL = "https://platform.twitter.com/widgets.js";

let widgetsScript: Promise<void> | null = null;

function loadXWidgets(): Promise<void> {
  if (window.twttr?.widgets) return Promise.resolve();
  if (!widgetsScript) {
    widgetsScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = X_WIDGETS_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        widgetsScript = null;
        reject(new Error("could not load the X embed script"));
      };
      document.head.appendChild(script);
    });
  }
  return widgetsScript;
}

const Card = styled.a`
  display: block;
  max-width: 550px;
  padding: 16px 18px;
  border-radius: 12px;
  border: 1px solid ${({ theme }) => theme.lineStrong};
  overflow-wrap: anywhere;

  &:hover {
    text-decoration: none;
    background: ${({ theme }) => theme.hover};
  }
`;

const Host = styled.div`
  font-weight: 600;
  color: ${({ theme }) => theme.text};
`;

const Url = styled.div`
  font-size: 14px;
`;

const Unavailable = styled.div`
  max-width: 550px;
  padding: 14px 16px;
  border-radius: 12px;
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
  background: ${({ theme }) => theme.sunken};
`;

const Loading = styled.div`
  padding: 12px 0;
  font-size: 14px;
  color: ${({ theme }) => theme.textFaint};
`;

function LinkCard({ link }: { link: string }) {
  const url = webLink(link);
  if (url === null) return <Unavailable>This entry's link is not a web address: {link}</Unavailable>;
  const host = new URL(url).hostname.replace(/^www\./, "");
  return (
    <Card href={url} target="_blank" rel="noreferrer">
      <Host>{host}</Host>
      <Url>{link}</Url>
    </Card>
  );
}

function XEmbed({ id, link }: { id: string; link: string }) {
  const target = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const [state, setState] = useState<"loading" | "shown" | "unavailable">("loading");

  useEffect(() => {
    let cancelled = false;
    const element = target.current;
    if (!element) return;
    element.innerHTML = "";
    setState("loading");

    loadXWidgets()
      .then(() => window.twttr?.widgets.createTweet(id, element, { theme: theme.name === "dark" ? "dark" : "light", dnt: true, conversation: "none" }))
      .then((embedded) => {
        // A superseded run (re-render, or React's development double-mount) must
        // not leave a second copy of the post behind.
        if (cancelled) embedded?.remove();
        else setState(embedded ? "shown" : "unavailable");
      })
      .catch(() => {
        if (!cancelled) setState("unavailable");
      });

    return () => {
      cancelled = true;
      element.innerHTML = "";
    };
  }, [id, theme.name]);

  return (
    <div>
      {state === "loading" && <Loading>Loading the post from X…</Loading>}
      {state === "unavailable" && (
        <Unavailable>
          This post could not be shown: it may have been deleted or made private, or X may be blocked here.{" "}
          <a href={link} target="_blank" rel="noreferrer">
            Open the link
          </a>
        </Unavailable>
      )}
      <div ref={target} />
    </div>
  );
}

export default function PostPreview({ link }: { link: string }) {
  if (!link) return <Unavailable>This entry has no link.</Unavailable>;
  const xStatus = link.match(X_STATUS);
  return xStatus ? <XEmbed id={xStatus[1]} link={link} /> : <LinkCard link={link} />;
}
