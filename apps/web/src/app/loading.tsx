export default function Loading() {
  return (
    <div className="page route-loading" aria-busy="true">
      <p className="route-loading__status" role="status">
        Loading the workspace…
      </p>
      <div className="route-loading__block" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}
