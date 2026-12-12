import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import { AdminUniversitySchema } from "@/lib/validation/schemas";
import { recordAdminAuditLog } from "@/services/audit.service";

export async function GET(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { supabase } = guard;
  const { data, error } = await supabase
    .from("universities")
    .select("*, university_programs(*, admission_requirements(*))")
    .order("name", { ascending: true });

  if (error) return apiError("ADMIN_UNIVERSITIES_ERROR", error.message, 400);
  return apiOk({ universities: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminUniversitySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Universitet ma'lumotlari noto'g'ri.",
      400
    );
  }

  const { user, supabase } = guard;
  const d = parsed.data;

  const { data: uni, error: uniErr } = await supabase
    .from("universities")
    .insert({
      name: d.name,
      short_name: d.shortName,
      city: d.city,
      website_url: d.websiteUrl ?? null,
      description: d.description,
      is_demo: d.isDemo,
      status: d.status,
    })
    .select("*")
    .single();

  if (uniErr || !uni) {
    return apiError("UNI_CREATE_FAILED", uniErr?.message ?? "Xatolik", 400);
  }

  const { data: prog, error: progErr } = await supabase
    .from("university_programs")
    .insert({
      university_id: uni.id,
      name: d.programName,
      study_form: d.studyForm,
      required_subjects: d.requiredSubjects,
      status: d.status,
    })
    .select("*")
    .single();

  if (progErr || !prog) {
    return apiError("PROGRAM_CREATE_FAILED", progErr?.message ?? "Xatolik", 400);
  }

  await supabase.from("admission_requirements").insert({
    program_id: prog.id,
    academic_year: d.academicYear,
    certificate_benefit_note: d.certificateBenefitNote,
    application_deadline: d.applicationDeadline ?? null,
    official_source_name: d.officialSourceName,
    official_source_url: d.officialSourceUrl ?? null,
    verified_at: d.verifiedAt ?? new Date().toISOString().slice(0, 10),
    is_outdated: d.isOutdated,
    is_demo: d.isDemo,
    status: d.status,
  });

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "CREATE_UNIVERSITY_ADMISSION",
    entityType: "universities",
    entityId: uni.id,
    changes: { name: d.name, programName: d.programName },
  });

  return apiOk({ university: uni, program: prog }, 201);
}
