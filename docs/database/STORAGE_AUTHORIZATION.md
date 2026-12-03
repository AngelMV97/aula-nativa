# Storage Authorization

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-F3 |
| Ownership | AULA / SHARED |
| Last updated | 2026-12-02 |
| Implementation status | LOCALLY VALIDATED |
| Remote deployment | PENDING |
| Production readiness | NOT READY |

## 2. Purpose

This document establishes the Storage authorization contract and records the incremental security remediation implemented during G3-F3.

Storage authorization extends the application membership and material authorization foundations established during G3-F1 and G3-F2.

Its objectives are to:

- Protect private educational documents.
- Enforce material authorization during physical document access.
- Prevent unauthorized uploads and arbitrary object attribution.
- Preserve verified historical material references.
- Restrict direct client mutation of stored documents.
- Establish explicit application boundaries within shared Storage infrastructure.
- Preserve existing shared infrastructure behavior outside the Aula materials bucket.

## 3. Infrastructure ownership and scope

| Resource | Classification | G3-F3 treatment |
|---|---|---|
| materials bucket | AULA | Authorization remediation |
| course-materials bucket | SHARED / dependency review required | Historical behavior preserved |
| storage.objects | PLATFORM / SHARED | Policy changes only |
| storage.buckets | PLATFORM / SHARED | Configuration preserved |
| public.materials | AULA | Reference integrity and lifecycle protection |
| auth.users | SHARED | Unchanged |
| kuneo schema | KUNEO | Unchanged |

The materials bucket remains private.

The course-materials bucket remains public.

No bucket-specific file size or MIME restrictions were introduced during this stage.

The preservation of course-materials behavior does not establish its security or exclusive application ownership.

## 4. Historical security observations

The historical Storage configuration included four permissive policies:

- Allow read access.
- Allow teachers to upload.
- Authenticated users can read materials.
- Authenticated users can upload materials.

The global read policy allowed unrestricted object selection.

The global upload policy permitted authenticated identities to upload objects without application membership or material ownership verification.

The additional materials policies did not establish material-specific authorization.

Because permissive policies are combined using logical OR, introducing restrictive authorization conditions in additional permissive policies would not independently resolve the existing exposure.

G3-F3 therefore replaces the overlapping authorization behavior.

## 5. Remote inventory observations

The read-only remote inventory performed before implementation established the following resource counts.

| Resource | Observed count |
|---|---:|
| Storage buckets | 2 |
| course-materials objects | 203 |
| materials objects | 33 |
| Registered materials | 10 |
| Unreferenced materials objects | 23 |
| Uniquely referenced materials objects | 10 |
| Missing referenced objects | 0 |
| Duplicate material storage paths | 0 |
| Conflicting verified object owners | 0 |
| Historical root-level material references | 10 |

All ten registered material references were associated with existing Storage objects and consistent ownership metadata.

The inventory establishes an observed historical state, not a permanent deployment guarantee.

Remote preflight verification must be repeated before any authorized deployment.

No remote object was deleted, moved or copied into the isolated validation environment.

## 6. Storage authorization contract

| ID | Requirement |
|---|---|
| STO-01 | The materials bucket must remain private. |
| STO-02 | Direct material object access requires active Aula membership. |
| STO-03 | Object reads must enforce effective MAT authorization. |
| STO-04 | Unreferenced or ambiguously referenced objects must not be readable by clients. |
| STO-05 | New client-created material references must use structured object paths. |
| STO-06 | Material registration must precede direct client upload. |
| STO-07 | Clients must not claim arbitrary existing objects or assign foreign ownership. |
| STO-08 | Direct client overwrite and object relocation must be prohibited. |
| STO-09 | Physical object deletion and material deletion require coordinated lifecycle management. |
| STO-10 | Signed URL issuance requires effective document authorization. |
| STO-11 | Membership and educational relationship revocation must prevent newly authorized access. |
| STO-12 | Verified historical material references must remain accessible to authorized identities. |
| STO-13 | Historical orphan cleanup requires a separate controlled procedure. |
| STO-14 | Privileged backend operations must enforce equivalent application authorization. |
| STO-15 | Shared infrastructure changes must preserve required Kuneo behavior. |
| STO-16 | File size, type and content must be validated before processing. |
| STO-17 | Partial upload and deletion failures require explicit recovery procedures. |

## 7. Material object reference model

### 7.1 Authoritative reference

The authoritative relationship between material metadata and a physical document is established through public.materials.storage_path.

Object authorization requires consistency between:

- The material record.
- Its authoritative owner_id.
- Its registered storage_path.
- The corresponding object in the materials bucket.
- The object's owner_id.
- The effective material authorization contract.

Object ownership alone does not grant document access.

### 7.2 Structured paths

New client-created material references use the following structure:

`{owner_id}/{material_id}/source.{extension}`

The path is relative to the materials bucket.

The bucket name is not included in storage_path.

The original filename remains material metadata rather than an authoritative Storage path.

New material registration must establish the material identifier and its corresponding structured path before uploading the document.

### 7.3 Reference integrity

G3-F3 introduces material storage reference validation and uniqueness protection.

Client-created references must satisfy the structured path requirements.

Existing objects cannot be claimed through new arbitrary client material registrations.

Previously protected material attributes remain subject to G3-F2 restrictions.

The database does not introduce a separate path version column or an additional Storage reference table.

### 7.4 Historical references

Verified historical root-level references remain supported for authorized reads.

Historical references do not establish permission to create new legacy-format client references.

Historical objects must not be migrated or deleted automatically.

Unreferenced objects remain inaccessible to ordinary clients until a separate administrative reconciliation procedure is authorized.

## 8. Authorization functions

| Function | Responsibility |
|---|---|
| aula_is_valid_material_storage_path | Validate structured material object references |
| aula_guard_material_storage_reference | Protect material registration and reference integrity |
| aula_can_read_material_object | Enforce effective material and object read authorization |
| aula_can_upload_material_object | Enforce registered material upload authorization |
| aula_guard_material_storage_deletion | Prevent direct material deletion while an associated object exists |

The Storage authorization helpers depend on the application membership and material authorization foundations established during G3-F1 and G3-F2.

Privileged function execution and trigger invocation remain subject to the explicit privileges established by their migrations.

## 9. Effective object read authorization

The materials bucket permits direct authenticated reads only when the object satisfies the material reference and ownership requirements and the requester satisfies effective MAT authorization.

| Requester or object condition | Expected behavior |
|---|---|
| Active material owner | Authorized |
| Student with matching grade and educational relationship | Authorized for grade visibility |
| Student belonging to an explicitly authorized group | Authorized for group visibility |
| Active Aula member accessing community material | Authorized |
| Student without required educational relationship | Denied |
| Unrelated teacher accessing private material | Denied |
| Authenticated identity without Aula membership | Denied |
| Anonymous identity | Denied |
| Revoked Aula member | Denied |
| Unreferenced object | Denied |
| Inconsistent object ownership | Denied |

Group authorization does not require an additional grade match.

Community authorization does not require membership in a teacher-owned learning group.

Shared material access remains dependent on the current eligibility of its owner.

## 10. Upload authorization

The intended client upload sequence is:

1. Authenticate the requester.
2. Verify active Aula membership and publication eligibility.
3. Generate a material identifier.
4. Construct the corresponding structured Storage path.
5. Register the material with the authoritative owner and initial processing status.
6. Upload the document without overwrite behavior.
7. Request authorized backend processing.
8. Complete processing through trusted status transitions.

G3-F3 validates the database and Storage authorization requirements supporting this sequence.

The existing frontend upload workflow must be adapted before remote deployment.

Material registration and physical upload are separate operations and are not inherently atomic.

A failed upload may leave a registered material without an associated object.

Recovery, retry and cancellation must account for this intermediate state.

## 11. Material and object lifecycle

Direct client object overwrite, relocation and deletion are not authorized by the new materials policies.

Direct deletion of a material record is permitted only when:

- The requester satisfies material management authorization.
- No corresponding physical object exists.

A material with an existing object requires coordinated deletion through an authorized backend operation.

The deletion guard does not physically delete Storage objects.

Trusted backend and administrative operations remain responsible for coordinated lifecycle management.

Physical object deletion must use the Storage API rather than direct deletion of storage.objects metadata.

The current deletion guard does not establish complete concurrency protection between independent upload and material deletion operations.

## 12. Shared Storage policies

The historical global policies are restricted to the explicitly identified course-materials bucket.

The two historical materials-specific permissive policies are removed.

The resulting policy inventory is:

| Policy | Operation | Scope |
|---|---|---|
| Allow read access | SELECT | course-materials |
| Allow teachers to upload | INSERT | course-materials |
| Aula members can read authorized material objects | SELECT | materials |
| Aula members can upload registered material objects | INSERT | materials |

The materials SELECT policy delegates effective object authorization to the dedicated read helper.

The materials INSERT policy requires the authenticated object owner and registered material upload authorization.

No direct client UPDATE or DELETE policies are introduced.

The historical policy names are preserved for traceability.

The historical course-materials upload policy does not establish teacher-specific authorization despite its name.

Its broader security review remains pending.

## 13. Signed URL authorization

Signed URL issuance for materials objects requires effective object read authorization.

The existing frontend uses a requested duration of 60 seconds.

G3-F3 does not impose that duration as a global maximum.

Integrated validation confirmed that a short-lived signed URL permits document access while valid and denies access after expiration.

Membership and educational relationship revocation prevent newly authorized document access and newly authorized signed URL issuance.

Previously issued signed URLs may remain usable until their expiration.

Previously downloaded documents cannot be revoked through Storage authorization.

## 14. Storage security findings

| ID | Observation | Status |
|---|---|---|
| STO-OBS01 | Historical global Storage read policy | LOCALLY MITIGATED FOR MATERIALS |
| STO-OBS02 | Historical unrestricted authenticated uploads | LOCALLY MITIGATED FOR MATERIALS |
| STO-OBS03 | Object reads independent of material authorization | LOCALLY MITIGATED |
| STO-OBS04 | Upload before material registration | DATABASE AND STORAGE LOCALLY MITIGATED; CLIENT ADAPTATION PENDING |
| STO-OBS05 | Insufficient material path and attribution validation | LOCALLY MITIGATED |
| STO-OBS06 | Missing material storage reference uniqueness | LOCALLY MITIGATED |
| STO-OBS07 | Historical unreferenced objects | CLIENT ACCESS LOCALLY MITIGATED; CLEANUP PENDING |
| STO-OBS08 | Privileged material processing and retrieval | OPEN |
| STO-OBS09 | Signed URL authorization and lifetime limitations | PARTIALLY MITIGATED |
| STO-OBS10 | Uncoordinated material and object deletion | PARTIALLY MITIGATED |
| STO-OBS11 | Shared bucket dependencies and authorization | PARTIALLY VALIDATED |
| STO-OBS12 | File size, type and content validation | OPEN |

Local mitigation does not establish remote remediation.

## 15. Incremental implementation

### 15.1 Application migrations

| Migration | Responsibility |
|---|---|
| 20261202000500_aula_material_storage_integrity.sql | Material storage reference integrity |
| 20261202000600_aula_storage_authorization_helpers.sql | Object read and upload authorization |
| 20261202000700_aula_material_storage_lifecycle.sql | Material deletion lifecycle protection |

All three migrations are classified as AULA-owned.

### 15.2 Shared infrastructure implementation

`supabase/shared-infrastructure/03_aula_storage_authorization.sql`

This script is classified as SHARED.

It remains outside the automatic application migration directory.

The historical shared Storage reconstruction script remains unchanged.

The shared authorization script requires the G3-F3 application migrations and the expected historical Storage policy inventory.

Remote execution requires explicit authorization and a coordinated deployment procedure.

## 16. Validation evidence

| Validation block | Result |
|---|---|
| F3-C04 — Storage reference integrity | 18/18 PASS |
| F3-C06 — Storage authorization helpers | 26/26 PASS |
| F3-D04 — Storage policy structure | 12/12 PASS |
| F3-E01 — Storage API regression | 55/55 PASS |
| F3-E02 — Material authorization regression | 40/40 PASS |
| F3-E03 — Integrated Storage regression | 18/18 PASS |
| Combined G3-F3 result | 169/169 PASS |

Auxiliary checks, migration execution confirmations and diagnostic attempts are excluded from the scenario totals.

### 16.1 Storage API regression

The regression used actual local Supabase Auth, REST and Storage requests.

The 55 scenarios covered:

- Registered material creation and authorized uploads.
- Private and community document access.
- Signed URL issuance and use.
- Direct mutation restrictions.
- Material deletion lifecycle protection.
- Historical and unreferenced objects.
- Membership revocation.
- Preservation of course-materials behavior.
- Synthetic fixture restoration.

### 16.2 Material authorization regression

The original G3-F2 integrated regression was adapted to satisfy the new structured Storage reference requirements.

Nineteen material insertion rows were adapted.

Historical fixtures, test identifiers, expected SQLSTATE codes, transaction boundaries and identity transitions were preserved.

All 40 original regression scenarios passed.

### 16.3 Integrated Storage regression

The final 18 scenarios covered:

- Grade-based authorization.
- Explicit group authorization.
- Educational relationship revocation and restoration.
- Community access preservation.
- Object listing authorization.
- Inconsistent object ownership.
- Signed URL expiration.
- Environment restoration.

The listing regression used six synthetic material objects.

| Identity | Visible material folders |
|---|---:|
| Material owner | 5 |
| Authorized student | 3 |
| Authenticated external identity | 0 |
| Anonymous identity | 0 |

The deliberately inconsistent object was inaccessible to both the material owner and the student.

### 16.4 Corrective validation observations

Initial Storage API regression attempts stopped during synthetic identity verification.

A transcription error in the external synthetic identity identifier was corrected.

The authentication helper was enhanced to verify returned identity information without exposing access tokens.

Compatibility with local publishable and secret API keys was established during the successful regression.

A subsequent search of the local SQL and PowerShell validation files identified no remaining occurrences of the incorrect identifier.

No authorization migration was modified to resolve the authentication issue.

## 17. Validation environment and preservation

Validation used synthetic documents and synthetic application identities within the isolated Supabase environment.

Physical test objects were created and removed through the Storage API.

Controlled local ownership metadata adjustments were used only to reproduce historical references and inconsistent ownership fixtures.

These adjustments do not establish a production object management procedure.

The final restoration checks passed.

The original synthetic identity relationships and expected application fixture state were restored.

The Kuneo schema was not reconstructed or modified.

The external synthetic identity represents an application membership boundary, not a complete Kuneo functional installation.

## 18. Outstanding implementation requirements

Before production deployment, the application must establish:

- Registration-before-upload frontend behavior.
- Authorized material processing and reprocessing endpoints.
- Equivalent authorization for privileged backend operations.
- Authorized RAG and practice material retrieval.
- Coordinated material and physical object deletion.
- Recovery from partial upload and deletion failures.
- Concurrent operation integrity.
- File size, MIME and actual content validation.
- Controlled historical orphan reconciliation.
- Signed URL lifetime governance.
- Complete shared infrastructure and Kuneo compatibility review.
- Supabase CLI migration lifecycle validation.
- Remote migration history reconciliation.

## 19. Deployment and recovery considerations

G3-F3 was applied manually to the isolated local database.

No remote deployment is authorized by this document.

The remote inventory and policy preconditions must be verified again before deployment.

Application compatibility must be established before introducing the new Storage policies into the shared remote environment.

The deployment procedure must preserve verified historical references and avoid uncontrolled document deletion.

Recovery must not automatically restore historically insecure global Storage policies.

Any recovery action that affects shared infrastructure requires explicit review and authorization.

## 20. Implementation status

G3-F3 establishes and validates the local Storage authorization foundation for Aula Nativa.

DB-OBS06 and DB-OBS07 are locally mitigated for the materials bucket.

The broader shared Storage security review remains outstanding.

Privileged backend authorization, complete application compatibility, least-privilege grants and trusted application data integrity remain subject to remediation.

Production readiness remains NOT READY.

## 21. Related documentation

- [Material authorization](MATERIAL_AUTHORIZATION.md)
- [Database authorization](DATABASE_AUTHORIZATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Migration strategy](MIGRATION_STRATEGY.md)