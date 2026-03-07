import { Sparkles } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

interface FinalAnswerProps {
  answer: string
}

export function FinalAnswer({ answer }: FinalAnswerProps) {
  return (
    <section className="rounded-xl border border-primary/30 bg-primary/10 p-4">
      <header className="mb-2 flex items-center gap-2">
        <Sparkles className="size-4 text-primary" />
        <h3 className="text-sm font-semibold">Final Answer</h3>
      </header>
      <div className="prose prose-sm max-w-none leading-relaxed dark:prose-invert">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            p: ({ children }) => <p className="my-2 text-sm leading-relaxed">{children}</p>,
            code: ({ children }) => (
              <code className="rounded bg-background/60 px-1 py-0.5 font-mono text-xs">
                {children}
              </code>
            ),
            pre: ({ children }) => (
              <pre className="my-3 overflow-x-auto rounded-md border bg-background/70 p-3 text-xs">
                {children}
              </pre>
            ),
            ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
            ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
            strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          }}
        >
          {answer}
        </ReactMarkdown>
      </div>
    </section>
  )
}
