export function FaqItem({
  question,
  children,
}: {
  question: string
  children: React.ReactNode
}) {
  return (
    <details className="group border-t border-[#8d6a4a] last:border-b">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-xl font-semibold [&::-webkit-details-marker]:hidden">
        {question}
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-5 flex-none transition-transform group-open:rotate-180"
        >
          <path
            d="M4 7l6 6 6-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </summary>
      <p className="pb-5">{children}</p>
    </details>
  )
}
