export type Me = { id?: string; firstName: string; lastName: string; email: string; role: string; photoUrl: string | null; privileges?: string[] };

export const isStaff = (role?: string) => role == "ADMIN" || role == "STAFF" || role == "FINANCE";

export function Avatar({ me, size = 36 }: { me: Pick<Me, "firstName" | "lastName" | "photoUrl">; size?: number }) {
  return me.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={me.photoUrl} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover ring-2 ring-gold" />
  ) : (
    <span
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue to-navy font-semibold text-white ring-2 ring-gold"
    >
      {me.firstName[0]}
      {me.lastName?.[0]}
    </span>
  );
}
