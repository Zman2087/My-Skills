/** Wire types for the notes API (see the API's api/openapi.yaml). */
export interface Note {
  id: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface NotePage {
  items: Note[];
  next_cursor: string | null;
}

export interface NoteFields {
  title: string;
  body: string;
}

export interface FieldError {
  field: string;
  message: string;
}

/** RFC 9457 problem details, as the API returns them. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: FieldError[];
}
