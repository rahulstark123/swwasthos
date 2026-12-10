/** What the queue screen receives. Shared by the server and the browser. */

export type QueueStatusKey = "waiting" | "in-room" | "done";

export type QueueRow = {
  id: string;
  token: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  doctorName: string | null;
  reason: string | null;
  status: QueueStatusKey;
  /** Clock time the patient arrived, clinic local, "HH:MM". */
  arrivedAt: string;
};

/** A booked visit at this outlet today that is not in the queue yet. */
export type ScheduledRow = {
  appointmentId: string;
  /** Clock time of the visit, clinic local, "HH:MM". */
  time: string;
  /** Null for online bookings until the front desk chooses the patient. */
  patientId: string | null;
  patientName: string;
  doctorName: string;
  visitType: string | null;
  status: "CONFIRMED" | "PENDING_APPROVAL";
  /** How the visit was booked: the public appointment link, the patient portal, or the front desk. */
  source: "ONLINE" | "FRONT_DESK" | "PATIENT_PORTAL";
  /** In the clinic, or a video or phone consultation. */
  mode: "IN_CLINIC" | "VIDEO" | "PHONE";
};

export type QueueDoctor = { id: string; name: string; speciality: string };

export type QueueView = {
  outlet: { id: string; name: string; branch: string };
  /** The queue date shown, YYYY-MM-DD. Today unless another date was asked for. */
  serviceDate: string;
  /** The clinic's date today, YYYY-MM-DD. */
  today: string;
  /** The last date a token can be issued for, YYYY-MM-DD. */
  maxDate: string;
  entries: QueueRow[];
  scheduled: ScheduledRow[];
  doctors: QueueDoctor[];
};
