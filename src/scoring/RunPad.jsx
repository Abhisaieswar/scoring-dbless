const RUNS = [0, 1, 2, 3, 4, 6];

const classOf = (r) =>
  'run-btn' + (r === 4 ? ' four' : r === 6 ? ' six' : '');

export default function RunPad({ onRun }) {
  return (
    <div className="run-grid">
      {RUNS.map((r) => (
        <button key={r} className={classOf(r)} onClick={() => onRun(r)}>
          {r}
        </button>
      ))}
    </div>
  );
}
