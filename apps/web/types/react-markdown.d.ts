declare module "react-markdown" {
  import type { ComponentType, ReactNode } from "react";
  type ReactMarkdownProps = {
    children?: ReactNode;
  };
  const ReactMarkdown: ComponentType<ReactMarkdownProps>;
  export default ReactMarkdown;
}
