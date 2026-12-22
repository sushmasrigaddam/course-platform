const ProgressBar = ({
  completed = 0,
  total = 0,
  color = "#3B82F6",
  height = "8px",
  backgroundColor = "#E5E7EB",
  className = "",
}) => {
  const percentage =
    total > 0
      ? Math.min(100, Math.max(0, (completed / total) * 100))
      : 0;

  return (
    <div
      className="w-full overflow-hidden rounded-full"
      style={{ height, backgroundColor }}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${percentage}%`,
          backgroundColor: color,
        }}
      />
    </div>
  );
};

export default ProgressBar;