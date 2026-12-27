/** Who is signed in, as we show them: the same on the server and in the browser. */

type ClerkUser = {
  fullName: string | null;
  primaryEmailAddress: { emailAddress: string } | null;
  hasImage: boolean;
  imageUrl: string;
};

export type Who = {
  name: string;
  email: string;
  /** Only one they chose. Clerk makes one up for everybody else. */
  picture?: string;
};

export function whoIs(user: ClerkUser | null | undefined): Who {
  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  return {
    name: user?.fullName || email,
    email,
    picture: user?.hasImage ? user.imageUrl : undefined,
  };
}
