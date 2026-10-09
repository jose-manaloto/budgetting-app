type IconProps = {
  name:
    | "add"
    | "archive"
    | "back"
    | "cancel"
    | "dashboard"
    | "edit"
    | "forward"
    | "login"
    | "logout"
    | "paid"
    | "save"
    | "scan"
    | "trash"
    | "unarchive"
    | "upload"
    | "unpaid"
    | "users"
    | "view";
};

export function Icon({ name }: IconProps) {
  const paths = {
    add: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z",
    archive: "M4 4h16v4H4V4Zm2 6h12v10H6V10Zm4 2v6h4v-6h-4Z",
    back: "M10.8 5.4 4.2 12l6.6 6.6 1.4-1.4L8 13h12v-2H8l4.2-4.2-1.4-1.4Z",
    cancel: "m6.4 5 12.6 12.6-1.4 1.4L5 6.4 6.4 5Zm12.6 1.4L6.4 19 5 17.6 17.6 5 19 6.4Z",
    dashboard: "M4 5h7v7H4V5Zm9 0h7v4h-7V5ZM4 14h7v5H4v-5Zm9-3h7v8h-7v-8Z",
    edit: "M5 17.2V20h2.8L18.4 9.4l-2.8-2.8L5 17.2ZM20.7 7.1a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.5 1.5 3.8 3.8 1.5-1.5Z",
    forward: "M13.2 5.4 19.8 12l-6.6 6.6-1.4-1.4L16 13H4v-2h12l-4.2-4.2 1.4-1.4Z",
    login: "M10 17v-3H3v-4h7V7l5 5-5 5Zm8-12h-6V3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6v-2h6V5Z",
    logout: "M14 17v-3H7v-4h7V7l5 5-5 5ZM4 3h7v2H4v14h7v2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
    paid: "m9.2 16.6-4.3-4.3 1.4-1.4 2.9 2.9 8.5-8.5 1.4 1.4-9.9 9.9Z",
    save: "M5 3h12l2 2v16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 2v6h9V5H7Zm0 10v4h10v-4H7Z",
    scan: "M3 7V4a1 1 0 0 1 1-1h3v2H5v2H3Zm14-4h3a1 1 0 0 1 1 1v3h-2V5h-2V3ZM3 17h2v2h2v2H4a1 1 0 0 1-1-1v-3Zm16 2v-2h2v3a1 1 0 0 1-1 1h-3v-2h2ZM7 7h10v10H7V7Zm2 2v6h6V9H9Z",
    trash: "M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Zm3 2v8h2v-8H9Zm4 0v8h2v-8h-2Z",
    upload: "M11 16V6.8L7.4 10.4 6 9l6-6 6 6-1.4 1.4L13 6.8V16h-2ZM5 19h14v2H5v-2Z",
    unpaid: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-1.4 5 8.4 8.4-1.4 1.4L9.2 8.4 10.6 7Zm-1.2 8.4 8.4-8.4 1.4 1.4-8.4 8.4-1.4-1.4Z",
    unarchive: "M12 3 7 8h3v4h4V8h3l-5-5Zm-8 14h16v2H4v-2Z",
    users: "M8 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm8.5-1a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM2 20a6 6 0 0 1 12 0H2Zm11.5 0a7.5 7.5 0 0 0-2-5.1A5 5 0 0 1 21 17v3h-7.5Z",
    view: "M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12.5c-2.48 0-4.5-2.02-4.5-4.5S9.52 7.5 12 7.5s4.5 2.02 4.5 4.5-2.02 4.5-4.5 4.5zm0-7c-1.38 0-2.5 1.12-2.5 2.5s1.12 2.5 2.5 2.5 2.5-1.12 2.5-2.5-1.12-2.5-2.5-2.5z"
  };

  return (
    <svg className="button-icon" aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}

export function PaidAllIcon() {
  return (
    <svg className="button-icon button-icon-composite" aria-hidden="true" viewBox="0 0 24 24">
      <path d="M8 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm8.5-1a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM2 20a6 6 0 0 1 12 0H2Zm11.5 0a7.5 7.5 0 0 0-2-5.1A5 5 0 0 1 21 17v3h-7.5Z" />
      <circle className="button-icon-composite__badge" cx="18.5" cy="17.5" r="5.5" />
      <path d="M13.4 18 11.2 15.8 12.6 14.4 14.1 15.9 20.9 9.1 22.3 10.5 14.1 18Z" />
    </svg>
  );
}

export function UnpaidMarkIcon() {
  return (
    <span className="icon-cross" aria-hidden="true">
      <span />
      <span />
    </span>
  );
}

export function UnpaidAllMarkIcon() {
  return (
    <span className="icon-users-badge" aria-hidden="true">
      <svg className="button-icon" viewBox="0 0 24 24">
        <path d="M8 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm8.5-1a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM2 20a6 6 0 0 1 12 0H2Zm11.5 0a7.5 7.5 0 0 0-2-5.1A5 5 0 0 1 21 17v3h-7.5Z" />
      </svg>
      <span className="icon-users-badge__badge">
        <span className="icon-cross icon-users-badge__mark">
          <span />
          <span />
        </span>
      </span>
    </span>
  );
}
