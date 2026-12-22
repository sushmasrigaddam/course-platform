
const CustomTable = ({
  columns = [],
  data = [],
  border = false,
  striped = false,
  hover = true,
  rounded = "rounded-lg",
  headerBg = "bg-white",
  headerText = "text-gray-500",
  bodyText = "text-gray-700",
  borderColor = "border-gray-100",
  padding = "px-4 py-3",
  headerPadding = "px-4 py-3",
  rowHover = "hover:bg-gray-50",
  className = "",
  emptyMessage = "No records found",
}) => {
  return (
    <div className={`w-full overflow-x-auto ${rounded} ${className}`}>
      <table className="w-full border-collapse text-sm">
        <thead className={headerBg}>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={`${headerPadding} text-left font-semibold ${headerText}
                  ${border ? `border ${borderColor}` : ""} ${column.headerClass || ""}`}
                style={{ width: column.width }}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.length > 0 ? (
            data.map((row, index) => (
              <tr
                key={row.id ?? index}
                className={`
                  ${hover ? rowHover : ""}
                  ${striped && index % 2 === 1 ? "bg-gray-50" : ""}
                `}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`
                      ${padding} ${bodyText}
                      ${border ? `border ${borderColor}` : `border-b ${borderColor}`}
                      ${column.cellClass || ""}
                    `}
                  >
                    {column.render
                      ? column.render(row[column.key], row)
                      : row[column.key] ?? "-"}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={columns.length}
                className="p-6 text-center text-gray-500"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default CustomTable;
