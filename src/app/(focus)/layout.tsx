export default function FocusLayout({ children }: LayoutProps<"/">) {
  return <div className="flex-1 flex flex-col bg-paper">{children}</div>;
}
