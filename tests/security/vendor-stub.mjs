export const vendorCalls = [];

export default class SyntheticAnthropic {
  messages = {
    create: async () => {
      vendorCalls.push('anthropic.messages.create');
      throw new Error('QA vendor transport prohibited');
    },
  };
}
