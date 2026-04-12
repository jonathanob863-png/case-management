import { protectedProcedure, router } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { nistControls, soxControls, itilControls, doraControls, soc2Controls } from "../../drizzle/schema";
import { eq, asc } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";
import { cacheDel } from "../cache";

// ─── NIST CSF 2.0 SEED DATA ──────────────────────────────────────────────────
const NIST_SEED = [
  // GOVERN
  { functionArea: "Govern", categoryRef: "GV.OC-01", categoryTitle: "Organizational Context", requirement: "The organizational mission is understood and informs cybersecurity risk management." },
  { functionArea: "Govern", categoryRef: "GV.OC-02", categoryTitle: "Internal & External Stakeholders", requirement: "Internal and external stakeholders are understood, and their needs and expectations regarding cybersecurity risk management are understood and considered." },
  { functionArea: "Govern", categoryRef: "GV.RM-01", categoryTitle: "Risk Management Strategy", requirement: "Risk management objectives are established and agreed to by organizational stakeholders." },
  { functionArea: "Govern", categoryRef: "GV.RM-02", categoryTitle: "Risk Appetite & Tolerance", requirement: "Risk appetite and risk tolerance statements are established, communicated, and maintained." },
  { functionArea: "Govern", categoryRef: "GV.RR-01", categoryTitle: "Roles & Responsibilities", requirement: "Organizational leadership is responsible and accountable for cybersecurity risk and fosters a culture that is risk-aware, ethical, and continually improving." },
  { functionArea: "Govern", categoryRef: "GV.SC-01", categoryTitle: "Supply Chain Risk Management", requirement: "A cybersecurity supply chain risk management program, strategy, objectives, policies, and processes are established and agreed to by organizational stakeholders." },
  // IDENTIFY
  { functionArea: "Identify", categoryRef: "ID.AM-01", categoryTitle: "Asset Management – Inventory", requirement: "Inventories of hardware managed by the organization are maintained." },
  { functionArea: "Identify", categoryRef: "ID.AM-02", categoryTitle: "Asset Management – Software", requirement: "Inventories of software, services, and systems managed by the organization are maintained." },
  { functionArea: "Identify", categoryRef: "ID.AM-03", categoryTitle: "Asset Management – Networks", requirement: "Representations of the organization's authorized network communication and internal and external network data flows are maintained." },
  { functionArea: "Identify", categoryRef: "ID.AM-07", categoryTitle: "Asset Management – Data", requirement: "Inventories of data and corresponding metadata for designated data types are maintained." },
  { functionArea: "Identify", categoryRef: "ID.RA-01", categoryTitle: "Risk Assessment – Vulnerabilities", requirement: "Vulnerabilities in assets are identified, validated, and recorded." },
  { functionArea: "Identify", categoryRef: "ID.RA-02", categoryTitle: "Risk Assessment – Threat Intel", requirement: "Cyber threat intelligence is received from information sharing forums and sources." },
  { functionArea: "Identify", categoryRef: "ID.RA-05", categoryTitle: "Risk Assessment – Likelihood & Impact", requirement: "Threats, vulnerabilities, likelihoods, and impacts are used to understand inherent risk and inform prioritization." },
  { functionArea: "Identify", categoryRef: "ID.IM-01", categoryTitle: "Improvement – Lessons Learned", requirement: "Improvements are identified from evaluations." },
  // PROTECT
  { functionArea: "Protect", categoryRef: "PR.AA-01", categoryTitle: "Identity Management – Credentials", requirement: "Identities and credentials for authorized users, services, and hardware are managed by the organization." },
  { functionArea: "Protect", categoryRef: "PR.AA-02", categoryTitle: "Identity Management – Least Privilege", requirement: "Identities are proofed and bound to credentials based on the context of interactions." },
  { functionArea: "Protect", categoryRef: "PR.AA-05", categoryTitle: "Identity Management – Access Control", requirement: "Access permissions, entitlements, and authorizations are defined in a policy, managed, enforced, and reviewed." },
  { functionArea: "Protect", categoryRef: "PR.AT-01", categoryTitle: "Awareness & Training", requirement: "Personnel are provided with awareness and training so that they possess the knowledge and skills to perform general tasks with cybersecurity risks in mind." },
  { functionArea: "Protect", categoryRef: "PR.DS-01", categoryTitle: "Data Security – At Rest", requirement: "The confidentiality, integrity, and availability of data-at-rest are protected." },
  { functionArea: "Protect", categoryRef: "PR.DS-02", categoryTitle: "Data Security – In Transit", requirement: "The confidentiality, integrity, and availability of data-in-transit are protected." },
  { functionArea: "Protect", categoryRef: "PR.IR-01", categoryTitle: "Technology Resilience – Backups", requirement: "Networks and environments are protected from unauthorized logical access and usage." },
  { functionArea: "Protect", categoryRef: "PR.PS-01", categoryTitle: "Platform Security – Config", requirement: "Configuration management practices are established and applied." },
  // DETECT
  { functionArea: "Detect", categoryRef: "DE.AE-02", categoryTitle: "Adverse Event Analysis", requirement: "Potentially adverse events are analyzed to better characterize them." },
  { functionArea: "Detect", categoryRef: "DE.AE-03", categoryTitle: "Adverse Event Analysis – Correlation", requirement: "Information is correlated from multiple sources." },
  { functionArea: "Detect", categoryRef: "DE.AE-06", categoryTitle: "Adverse Event Analysis – Reporting", requirement: "Information on adverse events is provided to authorized staff and tools." },
  { functionArea: "Detect", categoryRef: "DE.CM-01", categoryTitle: "Continuous Monitoring – Networks", requirement: "Networks and network services are monitored to find potentially adverse events." },
  { functionArea: "Detect", categoryRef: "DE.CM-03", categoryTitle: "Continuous Monitoring – Personnel", requirement: "Personnel activity and technology usage are monitored to find potentially adverse events." },
  { functionArea: "Detect", categoryRef: "DE.CM-06", categoryTitle: "Continuous Monitoring – External Services", requirement: "External service provider activities and services are monitored to find potentially adverse events." },
  // RESPOND
  { functionArea: "Respond", categoryRef: "RS.MA-01", categoryTitle: "Incident Management – Triage", requirement: "The characteristics of an incident are investigated to support categorization and prioritization." },
  { functionArea: "Respond", categoryRef: "RS.MA-02", categoryTitle: "Incident Management – Containment", requirement: "Incidents are contained." },
  { functionArea: "Respond", categoryRef: "RS.CO-02", categoryTitle: "Incident Response – Reporting", requirement: "Internal and external stakeholders are notified of incidents." },
  { functionArea: "Respond", categoryRef: "RS.AN-03", categoryTitle: "Incident Analysis – Root Cause", requirement: "Analysis is performed to establish what has taken place during an incident and the root cause of the incident." },
  { functionArea: "Respond", categoryRef: "RS.MI-01", categoryTitle: "Incident Mitigation", requirement: "Incidents are contained and their impacts are mitigated." },
  // RECOVER
  { functionArea: "Recover", categoryRef: "RC.RP-01", categoryTitle: "Incident Recovery – Plan", requirement: "The recovery portion of the incident response plan is executed once initiated from the incident response process." },
  { functionArea: "Recover", categoryRef: "RC.RP-02", categoryTitle: "Incident Recovery – Selection", requirement: "Recovery actions are selected, scoped, prioritized, and performed." },
  { functionArea: "Recover", categoryRef: "RC.CO-03", categoryTitle: "Recovery Communication", requirement: "Recovery activities and progress in restoring operational capabilities are communicated to designated internal and external stakeholders." },
  { functionArea: "Recover", categoryRef: "RC.CO-04", categoryTitle: "Recovery Communication – Public", requirement: "Public updates on incident recovery are shared using approved methods and messaging." },
];

// ─── SOX SEED DATA ────────────────────────────────────────────────────────────
const SOX_SEED = [
  // Section 302 – CEO/CFO Certifications
  { section: "Section 302", controlRef: "SOX-302-01", controlTitle: "Disclosure Controls Certification", requirement: "CEO and CFO must certify that they have reviewed the report and it does not contain material misstatements or omissions.", controlType: "Preventive" as const },
  { section: "Section 302", controlRef: "SOX-302-02", controlTitle: "Internal Control Effectiveness", requirement: "Officers certify that they are responsible for establishing and maintaining disclosure controls and procedures.", controlType: "Preventive" as const },
  { section: "Section 302", controlRef: "SOX-302-03", controlTitle: "Significant Deficiencies Disclosure", requirement: "Officers disclose to auditors and audit committee any significant deficiencies or material weaknesses in internal controls.", controlType: "Detective" as const },
  { section: "Section 302", controlRef: "SOX-302-04", controlTitle: "Fraud Disclosure", requirement: "Officers disclose any fraud involving management or employees with significant roles in internal controls.", controlType: "Detective" as const },
  // Section 404 – Management Assessment
  { section: "Section 404", controlRef: "SOX-404-01", controlTitle: "Internal Control Report", requirement: "Annual report must include a statement of management's responsibility for establishing and maintaining adequate internal control over financial reporting.", controlType: "Preventive" as const },
  { section: "Section 404", controlRef: "SOX-404-02", controlTitle: "ICFR Assessment", requirement: "Management must assess the effectiveness of internal control over financial reporting as of the end of the fiscal year.", controlType: "Detective" as const },
  { section: "Section 404", controlRef: "SOX-404-03", controlTitle: "Auditor Attestation", requirement: "The registered public accounting firm must attest to and report on management's assessment of internal controls.", controlType: "Detective" as const },
  { section: "Section 404", controlRef: "SOX-404-04", controlTitle: "Control Deficiency Remediation", requirement: "Material weaknesses identified in ICFR must be remediated and disclosed in a timely manner.", controlType: "Corrective" as const },
  { section: "Section 404", controlRef: "SOX-404-05", controlTitle: "IT General Controls", requirement: "IT general controls covering access management, change management, and computer operations must be documented and tested.", controlType: "Preventive" as const },
  { section: "Section 404", controlRef: "SOX-404-06", controlTitle: "Segregation of Duties", requirement: "Incompatible duties must be segregated to prevent any single individual from controlling all aspects of a financial transaction.", controlType: "Preventive" as const },
  { section: "Section 404", controlRef: "SOX-404-07", controlTitle: "Financial Close Process Controls", requirement: "Controls over the financial close and reporting process must be documented, tested, and effective.", controlType: "Detective" as const },
  // Section 409 – Real-time Disclosure
  { section: "Section 409", controlRef: "SOX-409-01", controlTitle: "Rapid Disclosure", requirement: "Issuers must disclose material changes in financial condition or operations on a rapid and current basis.", controlType: "Detective" as const },
  { section: "Section 409", controlRef: "SOX-409-02", controlTitle: "Material Event Monitoring", requirement: "Processes must exist to identify and escalate material events requiring rapid disclosure.", controlType: "Detective" as const },
  // Section 802 – Records Retention
  { section: "Section 802", controlRef: "SOX-802-01", controlTitle: "Audit Record Retention", requirement: "Audit or review workpapers must be retained for a period of 7 years from the end of the fiscal period.", controlType: "Preventive" as const },
  { section: "Section 802", controlRef: "SOX-802-02", controlTitle: "Document Destruction Policy", requirement: "Policies must prohibit destruction, alteration, or falsification of records relevant to federal investigations.", controlType: "Preventive" as const },
  // Section 906 – Criminal Penalties
  { section: "Section 906", controlRef: "SOX-906-01", controlTitle: "Periodic Report Certification", requirement: "Each periodic report containing financial statements must be accompanied by a written statement by CEO and CFO certifying compliance.", controlType: "Preventive" as const },
  // IT Controls
  { section: "IT Controls", controlRef: "SOX-IT-01", controlTitle: "Logical Access Controls", requirement: "Access to financial systems must be restricted to authorized personnel with documented access provisioning and de-provisioning processes.", controlType: "Preventive" as const },
  { section: "IT Controls", controlRef: "SOX-IT-02", controlTitle: "Change Management", requirement: "All changes to financial applications and infrastructure must follow a formal change management process with testing and approval.", controlType: "Preventive" as const },
  { section: "IT Controls", controlRef: "SOX-IT-03", controlTitle: "Computer Operations", requirement: "Batch processing, job scheduling, and incident management for financial systems must be controlled and monitored.", controlType: "Detective" as const },
  { section: "IT Controls", controlRef: "SOX-IT-04", controlTitle: "Data Backup & Recovery", requirement: "Financial data must be backed up regularly and recovery procedures must be tested to ensure data integrity.", controlType: "Corrective" as const },
];

// ─── ITIL 4 SEED DATA ─────────────────────────────────────────────────────────
const ITIL_SEED = [
  // Service Management Practices
  { practiceArea: "Service Desk", controlRef: "ITIL-SD-01", controlTitle: "Single Point of Contact", requirement: "A single point of contact is established for users to report issues, make requests, and receive communication." },
  { practiceArea: "Service Desk", controlRef: "ITIL-SD-02", controlTitle: "Incident Logging", requirement: "All incidents and service requests are logged, categorized, and prioritized consistently." },
  { practiceArea: "Service Desk", controlRef: "ITIL-SD-03", controlTitle: "User Communication", requirement: "Users are kept informed of the status and progress of their incidents and service requests." },
  { practiceArea: "Incident Management", controlRef: "ITIL-IM-01", controlTitle: "Incident Classification", requirement: "Incidents are classified by impact and urgency to determine priority and appropriate response." },
  { practiceArea: "Incident Management", controlRef: "ITIL-IM-02", controlTitle: "Incident Escalation", requirement: "Escalation procedures are defined and followed for incidents that cannot be resolved within agreed timeframes." },
  { practiceArea: "Incident Management", controlRef: "ITIL-IM-03", controlTitle: "Incident Resolution & Closure", requirement: "Incidents are resolved and closed with confirmation from the user and documentation of the resolution." },
  { practiceArea: "Incident Management", controlRef: "ITIL-IM-04", controlTitle: "Major Incident Process", requirement: "A separate major incident process exists for high-impact incidents requiring coordinated response." },
  { practiceArea: "Problem Management", controlRef: "ITIL-PM-01", controlTitle: "Problem Identification", requirement: "Problems are identified from incident trends, major incidents, and proactive analysis." },
  { practiceArea: "Problem Management", controlRef: "ITIL-PM-02", controlTitle: "Root Cause Analysis", requirement: "Root cause analysis is performed for known problems and documented in the known error database." },
  { practiceArea: "Problem Management", controlRef: "ITIL-PM-03", controlTitle: "Known Error Management", requirement: "Known errors and workarounds are documented and made available to support staff." },
  { practiceArea: "Change Enablement", controlRef: "ITIL-CE-01", controlTitle: "Change Classification", requirement: "Changes are classified as standard, normal, or emergency with appropriate approval workflows for each type." },
  { practiceArea: "Change Enablement", controlRef: "ITIL-CE-02", controlTitle: "Change Risk Assessment", requirement: "Risk and impact assessments are performed for all normal and emergency changes before approval." },
  { practiceArea: "Change Enablement", controlRef: "ITIL-CE-03", controlTitle: "Change Advisory Board", requirement: "A Change Advisory Board (CAB) reviews and approves significant changes on a scheduled basis." },
  { practiceArea: "Change Enablement", controlRef: "ITIL-CE-04", controlTitle: "Post-Implementation Review", requirement: "Post-implementation reviews are conducted for significant changes to assess success and capture lessons learned." },
  { practiceArea: "Service Level Management", controlRef: "ITIL-SL-01", controlTitle: "SLA Definition", requirement: "Service Level Agreements (SLAs) are defined, agreed, and documented for all services." },
  { practiceArea: "Service Level Management", controlRef: "ITIL-SL-02", controlTitle: "SLA Monitoring & Reporting", requirement: "Service performance against SLAs is monitored, measured, and reported to stakeholders regularly." },
  { practiceArea: "Service Level Management", controlRef: "ITIL-SL-03", controlTitle: "Service Review", requirement: "Regular service reviews are conducted with customers to assess satisfaction and identify improvements." },
  { practiceArea: "Configuration Management", controlRef: "ITIL-CM-01", controlTitle: "CMDB Maintenance", requirement: "A Configuration Management Database (CMDB) is maintained with accurate records of all configuration items." },
  { practiceArea: "Configuration Management", controlRef: "ITIL-CM-02", controlTitle: "CI Relationships", requirement: "Relationships between configuration items are recorded and maintained in the CMDB." },
  { practiceArea: "Configuration Management", controlRef: "ITIL-CM-03", controlTitle: "Configuration Audits", requirement: "Regular audits are conducted to verify the accuracy and completeness of the CMDB." },
  { practiceArea: "Release Management", controlRef: "ITIL-RM-01", controlTitle: "Release Planning", requirement: "Releases are planned, scheduled, and communicated to stakeholders with sufficient lead time." },
  { practiceArea: "Release Management", controlRef: "ITIL-RM-02", controlTitle: "Release Testing", requirement: "All releases are tested in a non-production environment before deployment to production." },
  { practiceArea: "Release Management", controlRef: "ITIL-RM-03", controlTitle: "Release Rollback", requirement: "Rollback procedures are defined and tested for all releases to enable recovery if deployment fails." },
  { practiceArea: "Availability Management", controlRef: "ITIL-AV-01", controlTitle: "Availability Requirements", requirement: "Availability requirements for services are agreed with the business and documented in SLAs." },
  { practiceArea: "Availability Management", controlRef: "ITIL-AV-02", controlTitle: "Availability Monitoring", requirement: "Service availability is continuously monitored and availability data is recorded and analysed." },
  { practiceArea: "Capacity & Performance", controlRef: "ITIL-CP-01", controlTitle: "Capacity Planning", requirement: "Capacity plans are produced to ensure services can meet current and future demand." },
  { practiceArea: "IT Asset Management", controlRef: "ITIL-AM-01", controlTitle: "Asset Lifecycle", requirement: "IT assets are managed throughout their lifecycle from acquisition to disposal." },
  { practiceArea: "IT Asset Management", controlRef: "ITIL-AM-02", controlTitle: "Asset Inventory", requirement: "An accurate and up-to-date inventory of all IT assets is maintained." },
  { practiceArea: "Continual Improvement", controlRef: "ITIL-CI-01", controlTitle: "Improvement Register", requirement: "A continual improvement register is maintained to track improvement initiatives and their outcomes." },
  { practiceArea: "Continual Improvement", controlRef: "ITIL-CI-02", controlTitle: "Improvement Measurement", requirement: "Metrics and KPIs are defined and used to measure the effectiveness of improvement initiatives." },
];

// ─── DORA SEED DATA ─────────────────────────────────────────────────────────
const DORA_SEED = [
  // Chapter II — ICT Risk Management (Art. 5–16)
  { articleRef: "Art. 5", title: "ICT Risk Management Framework", chapter: "ICT Risk Management", requirement: "Financial entities shall have a sound, comprehensive and well-documented ICT risk management framework as part of their overall risk management system." },
  { articleRef: "Art. 6", title: "ICT Systems, Protocols & Tools", chapter: "ICT Risk Management", requirement: "Financial entities shall use and maintain updated ICT systems, protocols and tools that are appropriate to support all operations and the provision of services." },
  { articleRef: "Art. 7", title: "Identification of ICT Risks", chapter: "ICT Risk Management", requirement: "Financial entities shall identify, classify and adequately document all ICT-supported business functions, roles and responsibilities, information assets and ICT assets." },
  { articleRef: "Art. 8", title: "Protection & Prevention", chapter: "ICT Risk Management", requirement: "Financial entities shall develop and document an information security policy defining rules to protect the confidentiality, integrity and availability of ICT assets." },
  { articleRef: "Art. 9", title: "Detection of Anomalous Activities", chapter: "ICT Risk Management", requirement: "Financial entities shall have in place mechanisms to promptly detect anomalous activities, including ICT network performance issues and ICT-related incidents." },
  { articleRef: "Art. 10", title: "Response & Recovery", chapter: "ICT Risk Management", requirement: "Financial entities shall put in place a comprehensive ICT business continuity policy, including ICT response and recovery plans." },
  { articleRef: "Art. 11", title: "Backup Policies & Recovery Methods", chapter: "ICT Risk Management", requirement: "Financial entities shall develop and document backup policies specifying the scope and frequency of backups, and shall develop recovery methods and procedures." },
  { articleRef: "Art. 12", title: "Learning & Evolving", chapter: "ICT Risk Management", requirement: "Financial entities shall gather information on vulnerabilities, cyber threats, ICT-related incidents, and analyse their impact on digital operational resilience." },
  { articleRef: "Art. 13", title: "Communication", chapter: "ICT Risk Management", requirement: "Financial entities shall have communication plans enabling responsible disclosure of ICT-related incidents or major vulnerabilities to clients and counterparts." },
  // Chapter III — ICT-Related Incident Management (Art. 17–23)
  { articleRef: "Art. 17", title: "ICT-Related Incident Management Process", chapter: "ICT Incident Reporting", requirement: "Financial entities shall define, establish and implement an ICT-related incident management process to detect, manage and notify ICT-related incidents." },
  { articleRef: "Art. 18", title: "Classification of ICT-Related Incidents", chapter: "ICT Incident Reporting", requirement: "Financial entities shall classify ICT-related incidents and determine their impact on the basis of criteria including the number of clients affected, duration, and geographical spread." },
  { articleRef: "Art. 19", title: "Reporting of Major ICT-Related Incidents", chapter: "ICT Incident Reporting", requirement: "Financial entities shall report major ICT-related incidents to the relevant competent authority using the initial, intermediate and final report templates." },
  { articleRef: "Art. 20", title: "Harmonisation of Reporting Content", chapter: "ICT Incident Reporting", requirement: "ESAs shall develop common draft regulatory technical standards to establish the content of the reports for major ICT-related incidents." },
  // Chapter IV — Digital Operational Resilience Testing (Art. 24–27)
  { articleRef: "Art. 24", title: "General Requirements for Resilience Testing", chapter: "Resilience Testing", requirement: "Financial entities shall establish, maintain and review a sound and comprehensive digital operational resilience testing programme as an integral part of the ICT risk management framework." },
  { articleRef: "Art. 25", title: "Testing of ICT Tools & Systems", chapter: "Resilience Testing", requirement: "The digital operational resilience testing programme shall provide for the execution of appropriate tests, such as vulnerability assessments, network security assessments, and scenario-based tests." },
  { articleRef: "Art. 26", title: "Advanced Testing (TLPT)", chapter: "Resilience Testing", requirement: "Financial entities identified by competent authorities shall carry out at least every 3 years advanced testing by means of threat-led penetration testing (TLPT)." },
  { articleRef: "Art. 27", title: "Requirements for Testers", chapter: "Resilience Testing", requirement: "Financial entities shall only use testers for TLPT that are of the highest suitability and reputability, possess technical and organisational capabilities, and are certified." },
  // Chapter V — Managing ICT Third-Party Risk (Art. 28–44)
  { articleRef: "Art. 28", title: "General Principles for ICT Third-Party Risk", chapter: "Third-Party Risk", requirement: "Financial entities shall manage ICT third-party risk as an integral component of ICT risk within their ICT risk management framework." },
  { articleRef: "Art. 29", title: "Preliminary Assessment of ICT Concentration Risk", chapter: "Third-Party Risk", requirement: "Financial entities shall assess whether the conclusion of a contractual arrangement on ICT services would lead to ICT concentration risk." },
  { articleRef: "Art. 30", title: "Key Contractual Provisions", chapter: "Third-Party Risk", requirement: "The rights and obligations of the financial entity and the ICT third-party service provider shall be clearly allocated and set out in writing." },
  { articleRef: "Art. 31", title: "Designation of Critical ICT Third-Party Providers", chapter: "Third-Party Risk", requirement: "ESAs shall designate the ICT third-party service providers that are critical for financial entities, taking into account systemic impact criteria." },
  // Chapter VI — Information-Sharing Arrangements (Art. 45)
  { articleRef: "Art. 45", title: "Information-Sharing Arrangements", chapter: "Information Sharing", requirement: "Financial entities may exchange amongst themselves cyber threat information and intelligence, including indicators of compromise, tactics, techniques and procedures." },
];

const SOC2_SEED = [
  // Security (Common Criteria)
  { trustServiceCategory: "Security", controlRef: "CC1.1", controlTitle: "COSO Principle 1: Integrity & Ethics", criteria: "The entity demonstrates a commitment to integrity and ethical values." },
  { trustServiceCategory: "Security", controlRef: "CC1.2", controlTitle: "Board Independence & Oversight", criteria: "The board of directors demonstrates independence from management and exercises oversight of internal controls." },
  { trustServiceCategory: "Security", controlRef: "CC2.1", controlTitle: "Information Quality", criteria: "The entity obtains or generates and uses relevant, quality information to support the functioning of internal control." },
  { trustServiceCategory: "Security", controlRef: "CC3.1", controlTitle: "Risk Identification", criteria: "The entity specifies objectives with sufficient clarity to enable the identification and assessment of risks relating to objectives." },
  { trustServiceCategory: "Security", controlRef: "CC3.2", controlTitle: "Risk Assessment", criteria: "The entity identifies risks to the achievement of its objectives and analyzes risks as a basis for determining how the risks should be managed." },
  { trustServiceCategory: "Security", controlRef: "CC4.1", controlTitle: "Monitoring Activities", criteria: "The entity selects, develops, and performs ongoing and/or separate evaluations to ascertain whether the components of internal control are present and functioning." },
  { trustServiceCategory: "Security", controlRef: "CC5.1", controlTitle: "Control Activities", criteria: "The entity selects and develops control activities that contribute to the mitigation of risks to the achievement of objectives to acceptable levels." },
  { trustServiceCategory: "Security", controlRef: "CC5.2", controlTitle: "Technology General Controls", criteria: "The entity also selects and develops general control activities over technology to support the achievement of objectives." },
  { trustServiceCategory: "Security", controlRef: "CC6.1", controlTitle: "Logical & Physical Access", criteria: "The entity implements logical access security software, infrastructure, and architectures over protected information assets." },
  { trustServiceCategory: "Security", controlRef: "CC6.2", controlTitle: "User Authentication", criteria: "Prior to issuing system credentials and granting system access, the entity registers and authorizes new internal and external users." },
  { trustServiceCategory: "Security", controlRef: "CC6.3", controlTitle: "Access Removal", criteria: "The entity authorizes, modifies, or removes access to data, software, functions, and other protected information assets based on roles." },
  { trustServiceCategory: "Security", controlRef: "CC7.1", controlTitle: "Threat Detection", criteria: "To meet its objectives, the entity uses detection and monitoring procedures to identify changes to configurations that result in the introduction of new vulnerabilities." },
  { trustServiceCategory: "Security", controlRef: "CC7.2", controlTitle: "Anomaly Monitoring", criteria: "The entity monitors system components and the operation of those components for anomalies that are indicative of malicious acts." },
  { trustServiceCategory: "Security", controlRef: "CC7.3", controlTitle: "Security Event Evaluation", criteria: "The entity evaluates security events to determine whether they could or have resulted in a failure to meet objectives." },
  { trustServiceCategory: "Security", controlRef: "CC7.4", controlTitle: "Incident Response", criteria: "The entity responds to identified security incidents by executing a defined incident response programme." },
  { trustServiceCategory: "Security", controlRef: "CC8.1", controlTitle: "Change Management", criteria: "The entity authorizes, designs, develops or acquires, configures, documents, tests, approves, and implements changes to infrastructure, data, software, and procedures." },
  { trustServiceCategory: "Security", controlRef: "CC9.1", controlTitle: "Risk Mitigation", criteria: "The entity identifies, selects, and develops risk mitigation activities for risks arising from potential business disruptions." },
  // Availability
  { trustServiceCategory: "Availability", controlRef: "A1.1", controlTitle: "System Availability Commitment", criteria: "The entity maintains, monitors, and evaluates current processing capacity and use of system components to manage capacity demand and to enable the implementation of additional capacity." },
  { trustServiceCategory: "Availability", controlRef: "A1.2", controlTitle: "Recovery Planning", criteria: "The entity authorizes, designs, develops or acquires, implements, operates, approves, maintains, and monitors environmental protections, software, data backup processes, and recovery infrastructure." },
  { trustServiceCategory: "Availability", controlRef: "A1.3", controlTitle: "Recovery Testing", criteria: "The entity tests recovery plan procedures supporting system recovery to meet its objectives." },
  // Processing Integrity
  { trustServiceCategory: "Processing Integrity", controlRef: "PI1.1", controlTitle: "Processing Accuracy", criteria: "The entity obtains or generates, uses, and communicates relevant, quality information regarding the objectives related to processing." },
  { trustServiceCategory: "Processing Integrity", controlRef: "PI1.2", controlTitle: "System Input Validation", criteria: "The entity implements policies and procedures over system inputs that result in products, services, and reporting to meet the entity's objectives." },
  { trustServiceCategory: "Processing Integrity", controlRef: "PI1.3", controlTitle: "Processing Completeness", criteria: "The entity implements policies and procedures over system processing to result in products, services, and reporting that are complete, accurate, and timely." },
  // Confidentiality
  { trustServiceCategory: "Confidentiality", controlRef: "C1.1", controlTitle: "Confidential Information Identification", criteria: "The entity identifies and maintains confidential information to meet the entity's objectives related to confidentiality." },
  { trustServiceCategory: "Confidentiality", controlRef: "C1.2", controlTitle: "Confidential Information Disposal", criteria: "The entity disposes of confidential information to meet the entity's objectives related to confidentiality." },
  // Privacy
  { trustServiceCategory: "Privacy", controlRef: "P1.1", controlTitle: "Privacy Notice", criteria: "The entity provides notice to data subjects about its privacy practices to meet the entity's objectives related to privacy." },
  { trustServiceCategory: "Privacy", controlRef: "P2.1", controlTitle: "Consent & Choice", criteria: "The entity communicates choices available regarding the collection, use, retention, disclosure, and disposal of personal information." },
  { trustServiceCategory: "Privacy", controlRef: "P3.1", controlTitle: "Data Collection", criteria: "Personal information is collected consistent with the entity's objectives related to privacy." },
  { trustServiceCategory: "Privacy", controlRef: "P4.1", controlTitle: "Data Use & Retention", criteria: "The entity limits the use, retention, and disposal of personal information to meet the entity's objectives related to privacy." },
  { trustServiceCategory: "Privacy", controlRef: "P5.1", controlTitle: "Data Subject Access", criteria: "The entity grants identified and authenticated data subjects the ability to access their stored personal information for review." },
  { trustServiceCategory: "Privacy", controlRef: "P6.1", controlTitle: "Third-Party Disclosure", criteria: "The entity discloses personal information to third parties with the consent of the data subject only for the purposes identified in the notice." },
  { trustServiceCategory: "Privacy", controlRef: "P7.1", controlTitle: "Data Quality", criteria: "The entity collects and maintains accurate, up-to-date, complete, and relevant personal information." },
  { trustServiceCategory: "Privacy", controlRef: "P8.1", controlTitle: "Complaint Management", criteria: "The entity implements a process for receiving, addressing, resolving, and communicating the resolution of inquiries, complaints, and disputes." },
];

// ─── ROUTER ───────────────────────────────────────────────────────────────────────
export const auditFrameworksRouter = router({

  // ── NIST ──────────────────────────────────────────────────────────────────

  nistList: protectedProcedure.query(async () => {
    const db = await getDb();
    return db.select().from(nistControls).orderBy(asc(nistControls.functionArea), asc(nistControls.categoryRef));
  }),

  nistSeed: protectedProcedure.mutation(async () => {
    const db = await getDb();
    const existing = await db.select().from(nistControls);
    if (existing.length > 0) return { seeded: 0, message: "Already seeded" };
    await db.insert(nistControls).values(NIST_SEED as any);
    return { seeded: NIST_SEED.length };
  }),

  nistUpdate: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Met", "Partial", "Not Met", "In Progress", "Not Applicable"]).optional(),
      maturityLevel: z.enum(["1", "2", "3", "4"]).optional(),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      await (await getDb()).update(nistControls).set({ ...data, updatedAt: new Date() } as any).where(eq(nistControls.id, id));
      return { ok: true };
    }),

  nistStats: protectedProcedure.query(async () => {
    const db = await getDb();
    const all = await db.select().from(nistControls);
    const total = all.length;
    const met = all.filter(c => c.status === "Met").length;
    const partial = all.filter(c => c.status === "Partial").length;
    const notMet = all.filter(c => c.status === "Not Met").length;
    const score = total > 0 ? Math.round(((met + partial * 0.5) / total) * 100) : 0;
    const byFunction: Record<string, { total: number; met: number; score: number }> = {};
    for (const c of all) {
      if (!byFunction[c.functionArea]) byFunction[c.functionArea] = { total: 0, met: 0, score: 0 };
      byFunction[c.functionArea].total++;
      if (c.status === "Met") byFunction[c.functionArea].met++;
      else if (c.status === "Partial") byFunction[c.functionArea].met += 0.5;
    }
    for (const fn of Object.keys(byFunction)) {
      byFunction[fn].score = Math.round((byFunction[fn].met / byFunction[fn].total) * 100);
    }
    return { total, met, partial, notMet, score, byFunction };
  }),

  nistAiGapAssessment: protectedProcedure
    .input(z.object({ functionArea: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const all = await db.select().from(nistControls);
      const filtered = input.functionArea ? all.filter(c => c.functionArea === input.functionArea) : all;
      const gaps = filtered.filter(c => c.status === "Not Met" || c.status === "Partial");
      const prompt = `You are a NIST Cybersecurity Framework 2.0 expert auditor. Review the following control gaps and provide a structured gap assessment with prioritised remediation recommendations.

NIST CSF Controls with Gaps (${gaps.length} of ${filtered.length}):
${gaps.map(c => `- [${c.categoryRef}] ${c.categoryTitle} (${c.functionArea}): Status=${c.status}, Maturity=${c.maturityLevel ?? "1"}
  Requirement: ${c.requirement}
  Notes: ${c.notes ?? "None"}`).join("\n")}

Provide:
1. Executive Summary (2-3 sentences)
2. Critical Gaps (top 5 by risk priority)
3. Remediation Roadmap (immediate / 30-day / 90-day actions)
4. Estimated maturity improvement if gaps are addressed`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a NIST CSF 2.0 compliance expert. Be specific, actionable, and reference control IDs." },
          { role: "user", content: prompt },
        ],
      });
      return { assessment: (response as any).choices?.[0]?.message?.content ?? "Assessment unavailable" };
    }),

  // ── SOX ───────────────────────────────────────────────────────────────────

  soxList: protectedProcedure.query(async () => {
    const db = await getDb();
    return db.select().from(soxControls).orderBy(asc(soxControls.section), asc(soxControls.controlRef));
  }),

  soxSeed: protectedProcedure.mutation(async () => {
    const db = await getDb();
    const existing = await db.select().from(soxControls);
    if (existing.length > 0) return { seeded: 0, message: "Already seeded" };
    await db.insert(soxControls).values(SOX_SEED as any);
    return { seeded: SOX_SEED.length };
  }),

  soxUpdate: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Effective", "Deficient", "Material Weakness", "In Progress", "Not Applicable"]).optional(),
      controlType: z.enum(["Preventive", "Detective", "Corrective"]).optional(),
      testingFrequency: z.enum(["Annual", "Quarterly", "Monthly", "Continuous"]).optional(),
      lastTested: z.string().max(1024).optional(),
      nextTest: z.string().max(1024).optional(),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, lastTested, nextTest, ...rest } = input;
      await (await getDb()).update(soxControls).set({
        ...rest,
        lastTested: lastTested ? new Date(lastTested) : undefined,
        nextTest: nextTest ? new Date(nextTest) : undefined,
        updatedAt: new Date(),
      } as any).where(eq(soxControls.id, id));
      return { ok: true };
    }),

  soxStats: protectedProcedure.query(async () => {
    const db = await getDb();
    const all = await db.select().from(soxControls);
    const total = all.length;
    const effective = all.filter(c => c.status === "Effective").length;
    const deficient = all.filter(c => c.status === "Deficient").length;
    const materialWeakness = all.filter(c => c.status === "Material Weakness").length;
    const score = total > 0 ? Math.round((effective / total) * 100) : 0;
    const bySection: Record<string, { total: number; effective: number; score: number }> = {};
    for (const c of all) {
      if (!bySection[c.section]) bySection[c.section] = { total: 0, effective: 0, score: 0 };
      bySection[c.section].total++;
      if (c.status === "Effective") bySection[c.section].effective++;
    }
    for (const s of Object.keys(bySection)) {
      bySection[s].score = Math.round((bySection[s].effective / bySection[s].total) * 100);
    }
    return { total, effective, deficient, materialWeakness, score, bySection };
  }),

  soxAiGapAssessment: protectedProcedure
    .input(z.object({ section: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const all = await db.select().from(soxControls);
      const filtered = input.section ? all.filter(c => c.section === input.section) : all;
      const gaps = filtered.filter(c => c.status !== "Effective" && c.status !== "Not Applicable");
      const prompt = `You are a SOX compliance expert auditor. Review the following control deficiencies and provide a structured assessment.

SOX Controls with Issues (${gaps.length} of ${filtered.length}):
${gaps.map(c => `- [${c.controlRef}] ${c.controlTitle} (${c.section}): Status=${c.status}, Type=${c.controlType}
  Requirement: ${c.requirement}
  Notes: ${c.notes ?? "None"}`).join("\n")}

Provide:
1. Executive Summary for Audit Committee
2. Material Weakness Risk Assessment
3. Prioritised Remediation Actions (by SOX section)
4. Testing recommendations for next audit cycle`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a SOX compliance expert. Be specific, reference control IDs, and focus on financial reporting risk." },
          { role: "user", content: prompt },
        ],
      });
      return { assessment: (response as any).choices?.[0]?.message?.content ?? "Assessment unavailable" };
    }),

  // ── ITIL ──────────────────────────────────────────────────────────────────

  itilList: protectedProcedure.query(async () => {
    const db = await getDb();
    return db.select().from(itilControls).orderBy(asc(itilControls.practiceArea), asc(itilControls.controlRef));
  }),

  itilSeed: protectedProcedure.mutation(async () => {
    const db = await getDb();
    const existing = await db.select().from(itilControls);
    if (existing.length > 0) return { seeded: 0, message: "Already seeded" };
    await db.insert(itilControls).values(ITIL_SEED as any);
    return { seeded: ITIL_SEED.length };
  }),

  itilUpdate: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Implemented", "Partial", "Not Implemented", "In Progress", "Not Applicable"]).optional(),
      maturityLevel: z.enum(["1", "2", "3", "4", "5"]).optional(),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      await (await getDb()).update(itilControls).set({ ...data, updatedAt: new Date() } as any).where(eq(itilControls.id, id));
      return { ok: true };
    }),

  itilStats: protectedProcedure.query(async () => {
    const db = await getDb();
    const all = await db.select().from(itilControls);
    const total = all.length;
    const implemented = all.filter(c => c.status === "Implemented").length;
    const partial = all.filter(c => c.status === "Partial").length;
    const notImpl = all.filter(c => c.status === "Not Implemented").length;
    const score = total > 0 ? Math.round(((implemented + partial * 0.5) / total) * 100) : 0;
    const byPractice: Record<string, { total: number; implemented: number; score: number }> = {};
    for (const c of all) {
      if (!byPractice[c.practiceArea]) byPractice[c.practiceArea] = { total: 0, implemented: 0, score: 0 };
      byPractice[c.practiceArea].total++;
      if (c.status === "Implemented") byPractice[c.practiceArea].implemented++;
      else if (c.status === "Partial") byPractice[c.practiceArea].implemented += 0.5;
    }
    for (const p of Object.keys(byPractice)) {
      byPractice[p].score = Math.round((byPractice[p].implemented / byPractice[p].total) * 100);
    }
    return { total, implemented, partial, notImpl, score, byPractice };
  }),

  itilAiGapAssessment: protectedProcedure
    .input(z.object({ practiceArea: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const all = await db.select().from(itilControls);
      const filtered = input.practiceArea ? all.filter(c => c.practiceArea === input.practiceArea) : all;
      const gaps = filtered.filter(c => c.status === "Not Implemented" || c.status === "Partial");
      const prompt = `You are an ITIL 4 service management expert. Review the following practice gaps and provide a structured maturity assessment.

ITIL 4 Controls with Gaps (${gaps.length} of ${filtered.length}):
${gaps.map(c => `- [${c.controlRef}] ${c.controlTitle} (${c.practiceArea}): Status=${c.status}, Maturity Level=${c.maturityLevel ?? "1"}
  Requirement: ${c.requirement}
  Notes: ${c.notes ?? "None"}`).join("\n")}

Provide:
1. Service Management Maturity Summary
2. Critical Practice Gaps (top 5 by business impact)
3. Improvement Roadmap (quick wins / 60-day / 6-month)
4. Recommended target maturity levels per practice area`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are an ITIL 4 service management expert. Be specific, reference control IDs, and focus on operational excellence." },
          { role: "user", content: prompt },
        ],
      });
      return { assessment: (response as any).choices?.[0]?.message?.content ?? "Assessment unavailable" };
    }),

  // ── DORA (Digital Operational Resilience Act) ─────────────────────────────────
  doraList: protectedProcedure.query(async () => {
    const db = await getDb();
    return db.select().from(doraControls).orderBy(asc(doraControls.id));
  }),
  doraSeed: protectedProcedure.mutation(async () => {
    const db = await getDb();
    const existing = await db.select().from(doraControls);
    if (existing.length > 0) return { seeded: 0, message: "Already seeded" };
    await db.insert(doraControls).values(DORA_SEED as any);
    return { seeded: DORA_SEED.length };
  }),
  doraUpdate: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]).optional(),
      maturityLevel: z.string().max(50).optional(),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(100).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      await (await getDb()).update(doraControls).set({ ...data, updatedAt: new Date() } as any).where(eq(doraControls.id, id));
      return { ok: true };
    }),
  doraStats: protectedProcedure.query(async () => {
    const db = await getDb();
    const all = await db.select().from(doraControls);
    const total = all.length;
    const compliant = all.filter(c => c.status === "Compliant").length;
    const partial = all.filter(c => c.status === "Partial").length;
    const nonCompliant = all.filter(c => c.status === "Non-Compliant").length;
    const inProgress = all.filter(c => c.status === "In Progress").length;
    const score = total > 0 ? Math.round(((compliant + partial * 0.5) / total) * 100) : 0;
    const byPillar: Record<string, { total: number; compliant: number; score: number }> = {};
    for (const c of all) {
      const pillar = c.chapter ?? "Unspecified";
      if (!byPillar[pillar]) byPillar[pillar] = { total: 0, compliant: 0, score: 0 };
      byPillar[pillar].total++;
      if (c.status === "Compliant") byPillar[pillar].compliant++;
      else if (c.status === "Partial") byPillar[pillar].compliant += 0.5;
    }
    for (const p of Object.keys(byPillar)) {
      byPillar[p].score = Math.round((byPillar[p].compliant / byPillar[p].total) * 100);
    }
    return { total, compliant, partial, nonCompliant, inProgress, score, byPillar };
  }),
  doraAiGapAssessment: protectedProcedure
    .input(z.object({ pillar: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const all = await db.select().from(doraControls);
      const filtered = input.pillar ? all.filter(c => c.chapter === input.pillar) : all;
      const gaps = filtered.filter(c => c.status === "Non-Compliant" || c.status === "Partial");
      const prompt = `You are a DORA (Digital Operational Resilience Act) compliance expert. Review the following control gaps and provide a structured gap assessment with prioritised remediation recommendations.
DORA Controls with Gaps (${gaps.length} of ${filtered.length}):
${gaps.map(c => `- [${c.articleRef}] ${c.title} (${c.chapter}): Status=${c.status}, Maturity=${c.maturityLevel ?? "N/A"}
  Requirement: ${c.requirement}
  Notes: ${c.notes ?? "None"}`).join("\n")}
Provide:
1. Executive Summary (2-3 sentences)
2. Critical Gaps (top 5 by regulatory risk)
3. Remediation Roadmap (immediate / 30-day / 90-day actions)
4. Key regulatory deadlines and enforcement considerations`;
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a DORA compliance expert. Be specific, actionable, and reference article numbers." },
          { role: "user", content: prompt },
        ],
      });
      return { assessment: (response as any).choices?.[0]?.message?.content ?? "Assessment unavailable" };
    }),

  // ─── SOC 2 ────────────────────────────────────────────────────────────────────
  soc2List: protectedProcedure.query(async () => {
    const db = await getDb();
    return db.select().from(soc2Controls).orderBy(asc(soc2Controls.id));
  }),
  soc2Seed: protectedProcedure.mutation(async () => {
    const db = await getDb();
    const existing = await db.select().from(soc2Controls);
    if (existing.length > 0) return { seeded: 0, message: "Already seeded" };
    await db.insert(soc2Controls).values(SOC2_SEED as any);
    return { seeded: SOC2_SEED.length };
  }),
  soc2Update: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Effective", "Deficient", "Needs Improvement", "In Progress", "Not Applicable"]).optional(),
      maturityLevel: z.string().max(50).optional(),
      testingFrequency: z.string().max(20).optional(),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(100).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      await (await getDb()).update(soc2Controls).set({ ...data, updatedAt: new Date() } as any).where(eq(soc2Controls.id, id));
      return { ok: true };
    }),
  soc2Stats: protectedProcedure.query(async () => {
    const db = await getDb();
    const all = await db.select().from(soc2Controls);
    const total = all.length;
    const effective = all.filter(c => c.status === "Effective").length;
    const deficient = all.filter(c => c.status === "Deficient").length;
    const needsImprovement = all.filter(c => c.status === "Needs Improvement").length;
    const inProgress = all.filter(c => c.status === "In Progress").length;
    const score = total > 0 ? Math.round(((effective + needsImprovement * 0.5) / total) * 100) : 0;
    const byCategory: Record<string, { total: number; effective: number; score: number }> = {};
    for (const c of all) {
      const cat = c.trustServiceCategory ?? "Unspecified";
      if (!byCategory[cat]) byCategory[cat] = { total: 0, effective: 0, score: 0 };
      byCategory[cat].total++;
      if (c.status === "Effective") byCategory[cat].effective++;
      else if (c.status === "Needs Improvement") byCategory[cat].effective += 0.5;
    }
    for (const k of Object.keys(byCategory)) {
      byCategory[k].score = Math.round((byCategory[k].effective / byCategory[k].total) * 100);
    }
    return { total, effective, deficient, needsImprovement, inProgress, score, byCategory };
  }),
  soc2AiGapAssessment: protectedProcedure
    .input(z.object({ category: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const all = await db.select().from(soc2Controls);
      const filtered = input.category ? all.filter(c => c.trustServiceCategory === input.category) : all;
      const gaps = filtered.filter(c => c.status === "Deficient" || c.status === "Needs Improvement");
      const prompt = `You are a SOC 2 compliance expert. Review the following control gaps and provide a structured gap assessment with prioritised remediation recommendations.
SOC 2 Controls with Gaps (${gaps.length} of ${filtered.length}):
${gaps.map(c => `- [${c.controlRef}] ${c.controlTitle} (${c.trustServiceCategory}): Status=${c.status}, Maturity=${c.maturityLevel ?? "N/A"}
  Criteria: ${c.criteria}
  Notes: ${c.notes ?? "None"}`).join("\n")}
Provide:
1. Executive Summary (2-3 sentences)
2. Critical Gaps (top 5 by audit risk)
3. Remediation Roadmap (immediate / 30-day / 90-day actions)
4. SOC 2 Type II readiness assessment`;
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a SOC 2 compliance expert. Be specific, actionable, and reference control IDs." },
          { role: "user", content: prompt },
        ],
      });
      return { assessment: (response as any).choices?.[0]?.message?.content ?? "Assessment unavailable" };
    }),
});
