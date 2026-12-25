"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { updateProfileSchema, toStr } from "@/lib/validation";
import { deleteResumePdf, saveResumePdf } from "@/lib/resume";

export type UpdateProfileState = {
  success?: boolean;
  error?: string;
  fieldErrors?: {
    phone?: string;
    resumePdf?: string;
    bio?: string;
  };
  values?: {
    phone: string;
    bio: string;
    resumePdf: string | null;
  };
};

export async function updateCandidateProfile(
  _prevState: UpdateProfileState,
  formData: FormData
): Promise<UpdateProfileState> {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return { error: "باید وارد شوید" };
  }

  if (session.user.role !== "CANDIDATE") {
    return { error: "این بخش فقط برای کارجوهاست" };
  }

  const rawValues = {
    phone: toStr(formData.get("phone")),
    bio: toStr(formData.get("bio")),
  };

  const parsed = updateProfileSchema.safeParse(rawValues);

  if (!parsed.success) {
    const fe = parsed.error.flatten().fieldErrors;
    return {
      fieldErrors: {
        phone: fe.phone?.[0],
        bio: fe.bio?.[0],
      },
      values: { phone: rawValues.phone, bio: rawValues.bio, resumePdf: null },
    };
  }

  const { phone, bio } = parsed.data;
  const fileEntry = formData.get("resumePdf");
  const file = fileEntry instanceof File ? fileEntry : null;
  const shouldRemove = formData.get("removeResume") === "1";

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) {
    return { error: "حساب کاربری یافت نشد" };
  }

  let resumePdf = user.resumePdf;
  let newResumePdf: string | null = null;
  let oldResumePdf: string | null = null;

  if (file && file.size > 0) {
    try {
      newResumePdf = await saveResumePdf(file, user.id);
      resumePdf = newResumePdf;
      oldResumePdf = user.resumePdf;
    } catch (e) {
      return {
        fieldErrors: { resumePdf: e instanceof Error ? e.message : "خطایی در ذخیره‌ی فایل رخ داد" },
        values: { phone: phone ?? "", bio: bio ?? "", resumePdf: user.resumePdf },
      };
    }
  } else if (shouldRemove && resumePdf) {
    oldResumePdf = resumePdf;
    resumePdf = null;
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        phone: phone || null,
        bio: bio || null,
        resumePdf,
      },
    });
  } catch (e) {
    // ذخیره در DB ناموفق بود؛ فایل تازه آپلودشده پاک شود تا orphan نماند
    // و رزومه‌ی قبلی (که هنوز حذف نشده) دست‌نخورده بماند.
    if (newResumePdf) await deleteResumePdf(newResumePdf);
    console.error("updateCandidateProfile failed:", e);
    return { error: "مشکلی در ذخیره‌ی پروفایل پیش آمد. لطفاً دوباره تلاش کنید." };
  }

  // فقط بعد از موفقیت DB، رزومه‌ی قدیمی/حذف‌شده را پاک می‌کنیم.
  if (oldResumePdf) await deleteResumePdf(oldResumePdf);

  revalidatePath("/candidate/profile");
  revalidatePath("/candidate");

  return {
    success: true,
    values: { phone: phone ?? "", bio: bio ?? "", resumePdf },
  };
}