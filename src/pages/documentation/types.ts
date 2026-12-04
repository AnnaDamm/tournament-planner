export type DocContent = {
  text?: string[]
  items?: string[]
  note?: string
  links?: Array<{ label: string; to: string }>
}

export type DocSection = DocContent & {
  title: string
  subsections?: Array<DocContent & { title: string }>
}

export type DocPage = {
  slug: string
  title: string
  summary: string
  sections: DocSection[]
}
