import { CheckIn, Slot } from '../domain/models';
import { Icon } from './Icon';
import { checkInTimeLabel, slotLabel } from './format';

export function SlotBadge({ slot }: { slot: Slot }) {
  return (
    <span className="se-slot" aria-hidden="true">
      {slot}
    </span>
  );
}

const statusText = {
  completed: 'Completed',
  available: 'Start',
  upcoming: 'Upcoming',
  missed: 'Missed',
} as const;

export function CheckInRow({
  checkIn,
  onStart,
  showStatus = true,
  dayStart,
}: {
  checkIn: CheckIn;
  onStart?: () => void;
  showStatus?: boolean;
  /** The study day's first check-in time, to label later calendar dates. */
  dayStart?: string;
}) {
  const actionable = checkIn.status === 'available' && !!onStart;
  const name = `${slotLabel[checkIn.slot]} check-in`;
  const time = checkInTimeLabel(checkIn.scheduledAt, dayStart);
  const body = (
    <>
      <SlotBadge slot={checkIn.slot} />
      <span className="se-row__details">
        <span className="se-row__name">{name}</span>
        <span className="se-muted">{time}</span>
      </span>
      {showStatus &&
        (checkIn.status === 'completed' ? (
          <span className="se-status se-status--completed">
            <Icon name="check-circle" size={16} />
            Completed
          </span>
        ) : checkIn.status === 'missed' ? (
          <span className="se-status se-status--missed">
            <Icon name="x-circle" size={16} />
            Missed
          </span>
        ) : actionable ? (
          <span className="se-status se-status--start">
            Start
            <Icon name="chevron-right" size={16} />
          </span>
        ) : (
          <span className="se-status se-status--upcoming">
            {statusText[checkIn.status]}
          </span>
        ))}
    </>
  );
  return actionable ? (
    <button
      type="button"
      className="se-row se-row--action"
      aria-label={`Start ${name.toLowerCase()}, ${time}`}
      onClick={onStart}
    >
      {body}
    </button>
  ) : (
    <div className="se-row">{body}</div>
  );
}
