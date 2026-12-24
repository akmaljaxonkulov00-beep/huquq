import { apiError, apiOk } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/auth/guards";
import {
  AdminProgramSchema,
  AdminUniversityOnlySchema,
  AdminUniversitySchema,
} from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/utils";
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

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { user, supabase } = guard;

  // Mavjud OTM ga yangi yo'nalish qo'shish
  if (body?.action === "add_program") {
    const parsedProg = AdminProgramSchema.safeParse(body);
    if (!parsedProg.success) {
      return apiError(
        "VALIDATION_ERROR",
        parsedProg.error.issues[0]?.message ?? "Yo'nalish ma'lumotlari noto'g'ri.",
        400
      );
    }
    const p = parsedProg.data;
    const { data: prog, error: progErr } = await supabase
      .from("university_programs")
      .insert({
        university_id: p.universityId,
        name: p.name,
        code: p.code ?? null,
        study_form: p.studyForm,
        language: p.language,
        required_subjects: p.requiredSubjects,
        status: p.status,
      })
      .select("*")
      .single();

    if (progErr || !prog) {
      return apiError("PROGRAM_CREATE_FAILED", progErr?.message ?? "Xatolik", 400);
    }

    await supabase.from("admission_requirements").insert({
      program_id: prog.id,
      academic_year: p.academicYear,
      certificate_benefit_note: p.certificateBenefitNote,
      application_deadline: p.applicationDeadline || null,
      official_source_name: p.officialSourceName,
      official_source_url: p.officialSourceUrl || null,
      verified_at: p.verifiedAt || new Date().toISOString().slice(0, 10),
      is_outdated: p.isOutdated,
      is_demo: p.isDemo,
      status: p.status,
    });

    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "CREATE_UNIVERSITY_PROGRAM",
      entityType: "university_programs",
      entityId: prog.id,
      changes: { universityId: p.universityId, name: p.name },
    });

    return apiOk({ program: prog }, 201);
  }

  // Yangi OTM + birinchi yo'nalish
  const parsed = AdminUniversitySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Universitet ma'lumotlari noto'g'ri.",
      400
    );
  }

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

export async function PATCH(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { user, supabase } = guard;

  if (body?.entity === "requirement" && typeof body.id === "string" && isValidUuid(body.id)) {
    const updates: Record<string, unknown> = {
      verified_at: new Date().toISOString().slice(0, 10),
    };
    if (typeof body.isOutdated === "boolean") updates.is_outdated = body.isOutdated;
    if (typeof body.isDemo === "boolean") updates.is_demo = body.isDemo;
    if (typeof body.certificateBenefitNote === "string") {
      updates.certificate_benefit_note = body.certificateBenefitNote.trim();
    }
    if (typeof body.officialSourceName === "string") {
      updates.official_source_name = body.officialSourceName.trim();
    }
    if (typeof body.officialSourceUrl === "string") {
      updates.official_source_url = body.officialSourceUrl.trim() || null;
    }

    const { error } = await supabase
      .from("admission_requirements")
      .update(updates)
      .eq("id", body.id);
    if (error) return apiError("REQ_UPDATE_FAILED", error.message, 400);

    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "UPDATE_ADMISSION_REQUIREMENT",
      entityType: "admission_requirements",
      entityId: body.id,
      changes: updates,
    });

    return apiOk({ updated: true });
  }

  const parsed = AdminUniversityOnlySchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.success ? "Universitet ID si kerak." : parsed.error.issues[0]?.message ?? "Noto'g'ri ma'lumot.",
      400
    );
  }

  const d = parsed.data;
  const { data: updated, error } = await supabase
    .from("universities")
    .update({
      name: d.name,
      short_name: d.shortName,
      city: d.city,
      website_url: d.websiteUrl || null,
      description: d.description,
      is_demo: d.isDemo,
      status: d.status,
    })
    .eq("id", d.id)
    .select("*")
    .single();

  if (error) return apiError("UNI_UPDATE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "UPDATE_UNIVERSITY",
    entityType: "universities",
    entityId: d.id,
    changes: { name: d.name, status: d.status },
  });

  return apiOk({ university: updated });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminUser(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const programId = searchParams.get("programId");
  const { user, supabase } = guard;

  if (programId) {
    if (!isValidUuid(programId)) {
      return apiError("VALIDATION_ERROR", "Yo'nalish ID si noto'g'ri.", 400);
    }
    const { error } = await supabase
      .from("university_programs")
      .delete()
      .eq("id", programId);
    if (error) return apiError("PROGRAM_DELETE_FAILED", error.message, 400);
    await recordAdminAuditLog(supabase, {
      adminUserId: user.userId,
      action: "DELETE_UNIVERSITY_PROGRAM",
      entityType: "university_programs",
      entityId: programId,
    });
    return apiOk({ deleted: true });
  }

  if (!id || !isValidUuid(id)) {
    return apiError("VALIDATION_ERROR", "Universitet ID si noto'g'ri.", 400);
  }

  const { error } = await supabase.from("universities").delete().eq("id", id);
  if (error) return apiError("UNI_DELETE_FAILED", error.message, 400);

  await recordAdminAuditLog(supabase, {
    adminUserId: user.userId,
    action: "DELETE_UNIVERSITY",
    entityType: "universities",
    entityId: id,
  });

  return apiOk({ deleted: true });
}
