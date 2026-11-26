// Shared avatar component.
export default function Avatar({ name = "?" }) { return <span className="grid h-8 w-8 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-blue-800">{name[0]?.toUpperCase()}</span>; }
