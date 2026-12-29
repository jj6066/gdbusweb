import {caseRequest} from './customerCases.js';

// Only a successful database write is considered a submitted case.
export async function createCustomerCase(caseData) {
  return caseRequest('',caseData);
}
