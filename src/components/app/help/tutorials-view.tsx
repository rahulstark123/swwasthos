import { Card, Icon, PageHeader } from "../ui";

export default function TutorialsView() {
  return (
    <>
      <PageHeader eyebrow="Help" title="Tutorials" description="Step-by-step guides for Swwasth OS." />

      <Card>
        <div className="flex flex-col items-center gap-gutter-sm p-gutter-xl text-center">
          <Icon name="video_library" className="text-headline-md text-primary" />
          <p className="font-headline text-title-lg text-on-surface">Coming soon</p>
          <p className="font-body text-body-md text-on-surface-variant">Tutorials are being prepared. Check back soon.</p>
        </div>
      </Card>
    </>
  );
}
