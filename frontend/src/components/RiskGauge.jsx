import { RadialBarChart, RadialBar, PolarAngleAxis } from 'recharts'

const getColor = (score) => {
  if (score >= 8) return '#ef4444'
  if (score >= 6) return '#f59e0b'
  if (score >= 4) return '#14b8a6'
  return '#64748b'
}

const getLabel = (score) => {
  if (score >= 8) return 'Critical Risk'
  if (score >= 6) return 'High Risk'
  if (score >= 4) return 'Medium Risk'
  return 'Low Risk'
}

/** Semi-circle AIVSS risk gauge built on recharts RadialBarChart.
 *  score: 0.0 – 10.0  */
export default function RiskGauge({ score = 0, size = 'md' }) {
  const color  = getColor(score)
  const label  = getLabel(score)
  const pct    = Math.round((score / 10) * 100)

  const dim = size === 'sm'
    ? { w: 160, h: 95, cx: 80, cy: 88, ir: 52, or: 75, fontSize: 'text-2xl' }
    : { w: 220, h: 130, cx: 110, cy: 120, ir: 72, or: 106, fontSize: 'text-4xl' }

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: dim.w, height: dim.h }}>
        <RadialBarChart
          width={dim.w}
          height={dim.h}
          cx={dim.cx}
          cy={dim.cy}
          innerRadius={dim.ir}
          outerRadius={dim.or}
          startAngle={180}
          endAngle={0}
          data={[{ value: pct, fill: color }]}
          barSize={dim.or - dim.ir}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar
            dataKey="value"
            cornerRadius={6}
            background={{ fill: '#1a2035' }}
          />
        </RadialBarChart>

        {/* Score text centred inside the arc */}
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-2 pointer-events-none">
          <span className={`${dim.fontSize} font-bold font-mono leading-none`} style={{ color }}>
            {score.toFixed(1)}
          </span>
          <span className="text-xs text-gray-500 mt-0.5">/ 10.0</span>
        </div>
      </div>

      {/* Label pill */}
      <span
        className="mt-2 text-xs font-medium font-mono px-3 py-1 rounded-full border"
        style={{
          color,
          backgroundColor: color + '18',
          borderColor: color + '40',
        }}
      >
        {label}
      </span>
    </div>
  )
}
