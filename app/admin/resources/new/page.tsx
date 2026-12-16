import { PageHeader } from "@/components/app/page-header"
import { ResourceForm } from "@/components/app/resource-form"

export default function NewResource() {
  return (
    <>
      <PageHeader title="New resource" description="A guide, template, checklist or tool people can download." />
      <ResourceForm />
    </>
  )
}
