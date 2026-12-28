// Payroll lists shared by several pages (the server keeps the same lists in config/payrollRules.js)

// PAYE is paid to the state the employee lives in (FCT: the FCT Internal Revenue Service)
export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi',
  'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
];

// Tax reliefs an employee can claim with proof (Nigeria Tax Act 2025)
export const RELIEF_KINDS = {
  rent: { label: 'Rent relief', paid: 'Rent paid in the year', proof: 'tenancy agreement or rent receipts', rule: '20% of the rent, up to ₦500,000' },
  life_insurance: { label: 'Life insurance', paid: 'Premiums paid in the year', proof: 'policy and premium receipts', rule: 'the full premiums' },
  mortgage_interest: { label: 'Mortgage interest', paid: 'Interest paid in the year', proof: 'lender’s interest statement', rule: 'the full interest, for the home you live in' },
};

export const RELIEF_STATUS = {
  pending: ['amber', 'Waiting for Finance'],
  approved: ['green', 'Approved'],
  rejected: ['red', 'Declined'],
  cancelled: ['gray', 'Withdrawn'],
  replaced: ['gray', 'Replaced by a newer claim'],
};
