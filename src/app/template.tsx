// Next also renders the root template around its standalone error routes.
// Context-dependent UI belongs inside ClientLayout's provider tree, not here.
export default function Template({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
