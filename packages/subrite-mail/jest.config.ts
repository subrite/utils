import { JestConfigWithTsJest, createDefaultPreset } from 'ts-jest';

const defaultPreset = createDefaultPreset({
  tsconfig: 'tsconfig.json',
});

const jestConfig: JestConfigWithTsJest = {
  testEnvironment: 'node',
  transform: {
    ...defaultPreset.transform,
    // '^.+\\.tsx?$': ['ts-jest', {}],
  },
};

export default jestConfig;
