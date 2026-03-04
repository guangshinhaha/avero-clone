DROP TABLE IF EXISTS audit_log, attachments, permissions, roles,
    timetable_slots, subjects, class_members, classes,
    departments, totp_secrets, sessions,
    parent_students, parent_profiles, student_profiles, staff_profiles,
    users, terms, academic_years CASCADE;
DROP TYPE IF EXISTS class_member_role, class_type, user_role;
